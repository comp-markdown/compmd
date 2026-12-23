;;; compmd-ts-drawing.el --- A CompMD or Markdown document drawn in place -*- lexical-binding: t; -*-

;; Copyright (C) 2026 The CompMD authors

;; Author: The CompMD authors
;; Assisted-by: Claude:claude-opus-5-5
;; URL: https://github.com/comp-markdown/compmd-ts-mode
;; SPDX-License-Identifier: Apache-2.0

;; This file is not part of GNU Emacs.

;;; Commentary:

;; The drawing (https://github.com/comp-markdown/compmd/blob/main/docs/editor-rendering.md, decisions 2 to 6): the
;; language server's plan for the lines a window shows (`compmd/drawing'), drawn by overlays.  A `hide' is invisible,
;; a `replace' a `display' string, an `insert' a `before-string', a `line' a string ending or starting in a newline, a
;; `prefix' a `line-prefix' and `wrap-prefix', so a wrapped line keeps its gutter, a `style' a face, and a `block' a
;; `display' string of its rows over its lines: a table wider than a window that wraps, laid out by the server for the
;; window's width, which each request sends.  Any other long line wraps as Emacs wraps it.  A mark gives way while the
;; cursor is on one of its `reveal' lines,
;; found by `cursor-sensor-functions'.  Each style is a face, `compmd-ts-heading-1' and the others, inheriting
;; Emacs's own, so a theme or the writer restyles it; a heading is larger in a graphical frame.
;;
;; `compmd-ts-drawing-mode' draws a buffer whose server is `compmd-lsp': a `compmd-ts-mode' buffer, and a
;; `markdown-mode' or `markdown-ts-mode' one, which Eglot starts the same server for.

;;; Code:

(require 'cl-lib)
(require 'eglot)
(require 'jsonrpc)
(require 'cursor-sensor)
(require 'outline)

(declare-function eglot--VersionedTextDocumentIdentifier "eglot")
(defvar compmd-ts-drawing-mode)
(defvar compmd-ts-lsp-modes)

(defgroup compmd-ts-drawing nil
  "CompMD and Markdown documents drawn in place."
  :group 'compmd-ts
  :prefix "compmd-ts-drawing-")

(defcustom compmd-ts-drawing-delay 0.2
  "Seconds without a change before the drawing is asked for again."
  :type 'number)

(defconst compmd-ts-drawing-primitives ["hide" "replace" "insert" "line" "prefix" "style" "block"]
  "The primitives this renderer draws: all seven.")

(defconst compmd-ts-drawing--margin 100
  "How many lines around a window's are asked for.
A scroll of a few lines needs no new plan.")

;;; Faces

(defconst compmd-ts-drawing--heading-heights [1.5 1.35 1.2 1.1 1.0 1.0]
  "How much larger each heading level is in a graphical frame.")

(dotimes (index 6)
  (let ((level (1+ index)))
    (custom-declare-face
     (intern (format "compmd-ts-heading-%d" level))
     `((((type graphic)) :inherit (bold ,(intern (format "outline-%d" level)))
        :height ,(aref compmd-ts-drawing--heading-heights index) :extend t)
       (t :inherit (bold ,(intern (format "outline-%d" level))) :extend t))
     (format "A level %d heading, drawn." level)
     :group 'compmd-ts-drawing)))

(defconst compmd-ts-drawing--faces
  '((text default "The drawing's plain text.")
    (heading-marker shadow "A heading's level, in place of its #s.")
    (code-language font-lock-type-face "A code block's language.")
    (code-fence shadow "A code block's fences, set back.")
    (code-inline font-lock-string-face "A code span.")
    (rule shadow "A thematic break, or the frontmatter's fences.")
    (bullet-1 font-lock-keyword-face "A list's bullet, at the first depth.")
    (bullet-2 font-lock-keyword-face "A list's bullet, at the second depth.")
    (bullet-3 font-lock-keyword-face "A list's bullet, at the third depth.")
    (bullet-4 font-lock-keyword-face "A list's bullet, at the fourth depth and deeper.")
    (checkbox-checked success "A task list's checked box.")
    (checkbox-unchecked font-lock-keyword-face "A task list's unchecked box.")
    (quote font-lock-comment-face "A block quote's bar.")
    (callout-note font-lock-function-name-face "A note's icon and title.")
    (callout-tip success "A tip's icon and title.")
    (callout-important font-lock-keyword-face "An important alert's icon and title.")
    (callout-warning warning "A warning's icon and title.")
    (callout-caution error "A caution's icon and title.")
    (table-border shadow "A table's borders.")
    (container-border font-lock-bracket-face "A container's gutter and markers.")
    (component font-lock-type-face "A component's name.")
    (slot font-lock-builtin-face "A slot's name.")
    (param shadow "A component's params, set back.")
    (frontmatter-md shadow "The frontmatter's md key, set back.")
    (frontmatter shadow "The frontmatter's lines, set back."))
  "The drawing's faces but the headings'.
Each is its name, the face it inherits, and its doc.")

(dolist (face compmd-ts-drawing--faces)
  (custom-declare-face (intern (format "compmd-ts-%s" (car face)))
                       `((t :inherit ,(cadr face)))
                       (nth 2 face)
                       :group 'compmd-ts-drawing))

(defun compmd-ts-drawing-face (style)
  "The face of the drawing's STYLE, such as `compmd.heading.2'.
A quote of any depth is `compmd-ts-quote'; a style without a face
of its own is `default'."
  (let ((face (intern (concat "compmd-ts-"
                              (replace-regexp-in-string
                               "\\." "-" (replace-regexp-in-string
                                          "\\`compmd\\.quote\\.[0-9]+\\'" "compmd.quote"
                                          (string-remove-prefix "compmd." style)))))))
    (if (facep face) face 'default)))

;;; The server

(defclass compmd-ts-server (eglot-lsp-server) ()
  "`compmd-lsp', which plans the drawing for a client that says it draws.")

(cl-defmethod eglot-client-capabilities ((_server compmd-ts-server))
  "Eglot's capabilities, and the drawing's primitives (decision 3)."
  (let ((capabilities (cl-call-next-method)))
    (plist-put capabilities :experimental
               `(:compmd (:drawing (:primitives ,compmd-ts-drawing-primitives :refreshSupport t))))))

(defun compmd-ts-server--of-folder (folder)
  "The running `compmd-ts-server' whose project's root is FOLDER, if any."
  (cl-loop for servers being the hash-values of eglot--servers-by-project
           thereis (seq-find (lambda (server)
                               (and (cl-typep server 'compmd-ts-server)
                                    (file-equal-p (project-root (eglot--project server)) folder)))
                             servers)))

(defun compmd-ts-server--follow-project ()
  "Give the buffer's project the server its folder already has.
A folder that gets its `compmd.config.json' while a server runs for it
is another project from then on, for which Eglot would find no server."
  (when (and buffer-file-name (apply #'derived-mode-p compmd-ts-lsp-modes))
    (let* ((project (eglot--current-project))
           (server (compmd-ts-server--of-folder (project-root project))))
      (when (and server (not (equal (eglot--project server) project)))
        (cl-callf2 delq server (gethash (eglot--project server) eglot--servers-by-project))
        (setf (eglot--project server) project)
        (push server (gethash project eglot--servers-by-project))))))

;; Before Eglot's own function on the hook, which looks for the buffer's server.
(add-hook 'after-change-major-mode-hook #'compmd-ts-server--follow-project -50)

(defvar compmd-ts-drawing--buffers nil
  "The buffers drawn, each asking again on a refresh from its server.")

(cl-defmethod eglot-handle-request ((server compmd-ts-server) (_method (eql compmd/drawing/refresh)) &rest _)
  "Ask for the plan of each buffer SERVER draws again."
  (dolist (buffer compmd-ts-drawing--buffers)
    (when (buffer-live-p buffer)
      (with-current-buffer buffer
        (when (eq (eglot-current-server) server)
          (compmd-ts-drawing-request)))))
  nil)

;;; The plan

;; A plan covers the lines it was asked for: those the buffer's windows show, with a margin.  It is asked for again
;; when the buffer changes, when a window is resized or starts or stops wrapping, and when a window shows a line the
;; drawn plan doesn't cover.  What a plan covers is recorded with it, once it is drawn: a request that fails, times
;; out or answers for an older version leaves the drawn plan and its lines as they were, so the next look asks again.

(defvar-local compmd-ts-drawing--plan nil
  "The drawn plan's marks, a vector of plists.")

(defvar-local compmd-ts-drawing--covered nil
  "The lines the drawn plan covers, (FIRST . LAST), counted from 0.")

(defvar-local compmd-ts-drawing--timer nil
  "The timer that asks for the plan after a change.")

(defun compmd-ts-drawing--line-start (line)
  "The position at the beginning of LINE, counted from 0."
  (save-excursion
    (goto-char (point-min))
    (forward-line line)
    (point)))

(defun compmd-ts-drawing--shown-lines ()
  "The lines the buffer's windows show, (FIRST . LAST), counted from 0.
Every line when no window shows it.  A window's end is worked out anew:
while a scroll's hooks run, its last known end is the one before."
  (let ((windows (get-buffer-window-list nil nil t)))
    (if (null windows)
        (cons 0 (count-lines (point-min) (point-max)))
      (cons (apply #'min (mapcar (lambda (window) (1- (line-number-at-pos (window-start window) t))) windows))
            (apply #'max (mapcar (lambda (window) (1- (line-number-at-pos (window-end window t) t))) windows))))))

(defun compmd-ts-drawing--covered-p ()
  "Whether the drawn plan covers every line the buffer's windows show."
  (let ((shown (compmd-ts-drawing--shown-lines))
        (covered compmd-ts-drawing--covered))
    (and covered (<= (car covered) (car shown)) (<= (cdr shown) (cdr covered)))))

(defun compmd-ts-drawing--version ()
  "The buffer's version, as Eglot last sent it to the server."
  (plist-get (eglot--VersionedTextDocumentIdentifier) :version))

(defun compmd-ts-drawing-request ()
  "Ask for the plan of the lines the windows show, with a margin; draw it.
The request waits for Eglot to send the buffer's changes.  A plan for an
older version than the buffer's is dropped: the change that made the
newer one asks again."
  (let* ((server (eglot-current-server))
         (buffer (current-buffer))
         (shown (compmd-ts-drawing--shown-lines))
         (lines (cons (max 0 (- (car shown) compmd-ts-drawing--margin))
                      (+ (cdr shown) compmd-ts-drawing--margin))))
    (when server
      (jsonrpc-async-request
       server :compmd/drawing
       `(:textDocument ,(eglot--VersionedTextDocumentIdentifier)
         :range (:start (:line ,(car lines) :character 0) :end (:line ,(cdr lines) :character 0))
         :window ,(compmd-ts-drawing--window)
         :inlayHints ,(if eglot-inlay-hints-mode t :json-false))
       :deferred 'compmd/drawing
       :success-fn (lambda (plan)
                     (when (and plan (buffer-live-p buffer))
                       (with-current-buffer buffer
                         (when (and compmd-ts-drawing-mode
                                    (>= (plist-get plan :version) (compmd-ts-drawing--version)))
                           (setq compmd-ts-drawing--plan (plist-get plan :marks)
                                 compmd-ts-drawing--covered lines)
                           (compmd-ts-drawing--sense)
                           (compmd-ts-drawing-draw)))))
       :error-fn #'ignore
       :timeout-fn #'ignore))))

(defun compmd-ts-drawing--after-change (&rest _)
  "Ask for the plan again once the buffer has been still for a moment."
  (when (timerp compmd-ts-drawing--timer)
    (cancel-timer compmd-ts-drawing--timer))
  (let ((buffer (current-buffer)))
    (setq compmd-ts-drawing--timer
          (run-with-idle-timer compmd-ts-drawing-delay nil
                               (lambda ()
                                 (when (buffer-live-p buffer)
                                   (with-current-buffer buffer
                                     (compmd-ts-drawing-request))))))))

(defun compmd-ts-drawing--after-scroll (window _start)
  "Ask for the plan again when a line in WINDOW is out of the drawn plan's."
  (with-current-buffer (window-buffer window)
    (unless (compmd-ts-drawing--covered-p)
      (compmd-ts-drawing-request))))

;;; Revealing

(defun compmd-ts-drawing--revealed-p (mark line)
  "Whether MARK gives way while the cursor is on LINE, counted from 0."
  (let ((reveal (plist-get mark :reveal)))
    (and reveal (<= (plist-get reveal :first) line (plist-get reveal :last)))))

(defun compmd-ts-drawing--sense ()
  "Put a sensor on each span of lines a mark gives way on.
It draws again when the cursor enters the span or leaves it."
  (remove-overlays (point-min) (point-max) 'compmd-ts-sensor t)
  (let (spans)
    (seq-doseq (mark compmd-ts-drawing--plan)
      (when-let* ((reveal (plist-get mark :reveal)))
        (cl-pushnew (cons (plist-get reveal :first) (plist-get reveal :last)) spans :test #'equal)))
    (save-restriction
      (widen)
      (dolist (span spans)
        (let ((overlay (make-overlay (compmd-ts-drawing--line-start (car span))
                                     (compmd-ts-drawing--line-start (1+ (cdr span))))))
          (overlay-put overlay 'compmd-ts-sensor t)
          ;; A function of each span's own, so cursor-sensor tells one span from the next.
          (overlay-put overlay 'cursor-sensor-functions
                       (list (lambda (_window _position _direction) (compmd-ts-drawing-draw)))))))))

;;; Drawing

(defun compmd-ts-drawing--width ()
  "The width of the window's text, in columns: 80 without a window."
  (let ((window (get-buffer-window nil t)))
    (if window (window-max-chars-per-line window) 80)))

(defun compmd-ts-drawing--wraps-p ()
  "Whether the buffer's window wraps long lines: it does without a window."
  (let ((window (get-buffer-window nil t)))
    (not (or truncate-lines
             (and window (truncated-partial-width-window-p window))))))

(defun compmd-ts-drawing--window ()
  "The window the server lays the drawing out for.
Its text's width, and whether it wraps."
  (list :width (compmd-ts-drawing--width) :wrap (if (compmd-ts-drawing--wraps-p) t :json-false)))

(defun compmd-ts-drawing--text (text style)
  "TEXT in the face of STYLE."
  (propertize text 'face (compmd-ts-drawing-face style)))

(defun compmd-ts-drawing--line-text (mark)
  "The text of the `line' MARK.
Its segments, then its fill repeated to the window's edge."
  (let* ((segments (mapconcat (lambda (segment)
                                (compmd-ts-drawing--text (plist-get segment :text) (plist-get segment :style)))
                              (plist-get mark :segments) ""))
         (fill (plist-get mark :fill))
         (cell (and fill (max 1 (string-width (plist-get fill :text))))))
    (if (or (null fill) (string-empty-p (plist-get fill :text)))
        segments
      (concat segments
              (compmd-ts-drawing--text
               (apply #'concat (make-list (max 0 (/ (- (compmd-ts-drawing--width) (string-width segments)) cell))
                                          (plist-get fill :text)))
               (plist-get fill :style))))))

(defun compmd-ts-drawing--hides-lines-p (mark)
  "Whether MARK hides whole lines.
Its range is from a line's start to a later line's start."
  (let* ((range (plist-get mark :range))
         (start (plist-get range :start))
         (end (plist-get range :end)))
    (and (equal (plist-get mark :kind) "hide")
         (zerop (plist-get start :character))
         (zerop (plist-get end :character))
         (> (plist-get end :line) (plist-get start :line)))))

(defun compmd-ts-drawing--stood-in-for (plan)
  "The lines hidden whole by PLAN, with a `line' above in their place.
Each is drawn over rather than hidden: Emacs displays no string at a
position it hides."
  (let ((hidden (mapcar (lambda (mark) (plist-get (plist-get (plist-get mark :range) :start) :line))
                        (seq-filter #'compmd-ts-drawing--hides-lines-p plan))))
    (seq-uniq
     (mapcar (lambda (mark) (plist-get mark :line))
             (seq-filter (lambda (mark)
                           (and (equal (plist-get mark :kind) "line")
                                (eq (plist-get mark :above) t)
                                (memq (plist-get mark :line) hidden)))
                         plan)))))

(defun compmd-ts-drawing--overlay (start end &rest properties)
  "An overlay of the drawing from START to END, with PROPERTIES."
  (let ((overlay (make-overlay start end nil t nil)))
    (overlay-put overlay 'compmd-ts-drawing t)
    (while properties
      (overlay-put overlay (pop properties) (pop properties)))
    overlay))

(defun compmd-ts-drawing--draw-mark (mark drawn-over)
  "Draw MARK, the lines DRAWN-OVER drawn over rather than hidden."
  (let ((kind (plist-get mark :kind)))
    (pcase kind
      ((or "hide" "replace")
       (let* ((range (plist-get mark :range))
              (region (eglot-range-region range))
              (first (plist-get (plist-get range :start) :line)))
         (cond
          ((and (compmd-ts-drawing--hides-lines-p mark) (memq first drawn-over))
           (let ((rest (compmd-ts-drawing--line-start (1+ first))))
             (when (< rest (cdr region))
               (compmd-ts-drawing--overlay rest (cdr region) 'invisible t))))
          ((equal kind "hide")
           (compmd-ts-drawing--overlay (car region) (cdr region) 'invisible t))
          (t
           (compmd-ts-drawing--overlay (car region) (cdr region)
                                       'display (compmd-ts-drawing--text (plist-get mark :text)
                                                                         (plist-get mark :style)))))))
      ("insert"
       (let ((position (car (eglot-range-region (list :start (plist-get mark :position)
                                                      :end (plist-get mark :position))))))
         (compmd-ts-drawing--overlay position position
                                     'before-string (compmd-ts-drawing--text (plist-get mark :text)
                                                                             (plist-get mark :style)))))
      ("line"
       (let* ((line (plist-get mark :line))
              (start (compmd-ts-drawing--line-start line))
              (end (save-excursion (goto-char start) (line-end-position)))
              (text (compmd-ts-drawing--line-text mark)))
         (cond
          ((and (eq (plist-get mark :above) t) (memq line drawn-over))
           (compmd-ts-drawing--overlay start end 'display text))
          ((eq (plist-get mark :above) t)
           (compmd-ts-drawing--overlay start start 'before-string (concat text "\n")))
          (t
           (compmd-ts-drawing--overlay end end 'after-string (concat "\n" text))))))
      ("block"
       (let* ((lines (plist-get mark :lines))
              (start (compmd-ts-drawing--line-start (plist-get lines :first)))
              (end (compmd-ts-drawing--line-start (1+ (plist-get lines :last))))
              (rows (mapconcat (lambda (row)
                                 (mapconcat (lambda (segment)
                                              (compmd-ts-drawing--text (plist-get segment :text) (plist-get segment :style)))
                                            row ""))
                               (plist-get mark :rows) "\n")))
         ;; The rows in place of the lines, the last line's newline kept when it has one.
         (compmd-ts-drawing--overlay start end
                                     'display (if (eq (char-before end) ?\n) (concat rows "\n") rows))))
      ("style"
       (let* ((range (plist-get mark :range))
              (region (eglot-range-region range))
              (whole (eq (plist-get mark :wholeLine) t))
              (face (compmd-ts-drawing-face (plist-get mark :style))))
         ;; To the window's edge: the newline in the face, which extends.
         (compmd-ts-drawing--overlay (car region)
                                     (if whole
                                         (compmd-ts-drawing--line-start (1+ (plist-get (plist-get range :end) :line)))
                                       (cdr region))
                                     'face (if whole (list '(:extend t) face) face)
                                     'priority 10))))))

(defun compmd-ts-drawing--draw-prefixes (plan)
  "Draw the prefixes of PLAN.
Each line has the texts of every mark on it, outermost first."
  (let ((prefixes (make-hash-table)))
    (dolist (mark plan)
      (when (equal (plist-get mark :kind) "prefix")
        (let ((lines (plist-get mark :lines))
              (text (compmd-ts-drawing--text (plist-get mark :text) (plist-get mark :style))))
          (cl-loop for line from (plist-get lines :first) to (plist-get lines :last)
                   do (puthash line (concat (gethash line prefixes "") text) prefixes)))))
    (maphash (lambda (line prefix)
               (compmd-ts-drawing--overlay (compmd-ts-drawing--line-start line)
                                           (compmd-ts-drawing--line-start (1+ line))
                                           'line-prefix prefix 'wrap-prefix prefix))
             prefixes)))

(defun compmd-ts-drawing-draw ()
  "Draw the last plan again, as the cursor is now.
A mark whose reveal lines hold the cursor's is left out."
  (save-excursion
    (save-restriction
      (widen)
      (remove-overlays (point-min) (point-max) 'compmd-ts-drawing t)
      (when compmd-ts-drawing-mode
        (let* ((line (1- (line-number-at-pos (window-point (or (get-buffer-window nil t) (selected-window))) t)))
               (shown (seq-remove (lambda (mark) (compmd-ts-drawing--revealed-p mark line))
                                  (append compmd-ts-drawing--plan nil)))
               (drawn-over (compmd-ts-drawing--stood-in-for shown)))
          (dolist (mark shown)
            (compmd-ts-drawing--draw-mark mark drawn-over))
          (compmd-ts-drawing--draw-prefixes shown))))))

(defun compmd-ts-drawing--resized (window)
  "Ask for the plan again when WINDOW, displaying the buffer, changed its size.
The server lays a wide table out for the window's width, and a line of
the drawing fills it."
  (with-current-buffer (window-buffer window)
    (compmd-ts-drawing-request)))

(defun compmd-ts-drawing--wrapping-changed (_symbol _value _operation where)
  "Ask for the plan again when lines in the buffer WHERE start or stop wrapping.
A watcher of `truncate-lines', called before it changes, so the plan is
asked for once the buffer has been still for a moment."
  (when (and (bufferp where) (buffer-live-p where))
    (with-current-buffer where
      (when compmd-ts-drawing-mode
        (compmd-ts-drawing--after-change)))))

(add-variable-watcher 'truncate-lines #'compmd-ts-drawing--wrapping-changed)

;;; The mode

;;;###autoload
(define-minor-mode compmd-ts-drawing-mode
  "Draw the document in place, by its language server's plan.
Headings, code blocks, lists, quotes, alerts, tables, and CompMD's
containers and components are drawn while the text stays as
written; the raw text comes back on the cursor's line."
  :lighter nil
  (if compmd-ts-drawing-mode
      (progn
        (cl-pushnew (current-buffer) compmd-ts-drawing--buffers)
        (cursor-sensor-mode 1)
        (add-hook 'after-change-functions #'compmd-ts-drawing--after-change nil t)
        (add-hook 'window-scroll-functions #'compmd-ts-drawing--after-scroll nil t)
        (add-hook 'window-size-change-functions #'compmd-ts-drawing--resized nil t)
        ;; The server counts the values the hints show in a table's cells.  Asked for after a moment: Eglot turns the
        ;; hints off too as it stops managing the buffer, when its server may be gone.
        (add-hook 'eglot-inlay-hints-mode-hook #'compmd-ts-drawing--after-change nil t)
        (compmd-ts-drawing-request))
    (setq compmd-ts-drawing--buffers (delq (current-buffer) compmd-ts-drawing--buffers))
    (remove-hook 'after-change-functions #'compmd-ts-drawing--after-change t)
    (remove-hook 'window-scroll-functions #'compmd-ts-drawing--after-scroll t)
    (remove-hook 'window-size-change-functions #'compmd-ts-drawing--resized t)
    (remove-hook 'eglot-inlay-hints-mode-hook #'compmd-ts-drawing--after-change t)
    (when (timerp compmd-ts-drawing--timer)
      (cancel-timer compmd-ts-drawing--timer))
    (cursor-sensor-mode -1)
    (setq compmd-ts-drawing--plan nil
          compmd-ts-drawing--covered nil)
    (remove-overlays (point-min) (point-max) 'compmd-ts-sensor t)
    (remove-overlays (point-min) (point-max) 'compmd-ts-drawing t)))

(defun compmd-ts-drawing--managed ()
  "Draw a buffer Eglot manages with a server that plans the drawing.
Stop drawing it when Eglot stops managing it."
  (let ((server (and (eglot-managed-p) (eglot-current-server))))
    (compmd-ts-drawing-mode
     (if (and (cl-typep server 'compmd-ts-server)
              (eglot-server-capable :experimental :compmd :drawing))
         1
       -1))))

(add-hook 'eglot-managed-mode-hook #'compmd-ts-drawing--managed)

(provide 'compmd-ts-drawing)

;;; compmd-ts-drawing.el ends here
