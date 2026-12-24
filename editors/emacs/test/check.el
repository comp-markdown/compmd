;;; check.el --- compmd-ts-mode checked in a batch Emacs, against local builds -*- lexical-binding: t; -*-

;;; Commentary:

;; The mode, the three grammars and the language server through Eglot, in an Emacs with no window.
;; `cargo make emacs-check' builds what it needs and runs it:
;;
;;   emacs --batch -l editors/emacs/test/check.el <built grammars' folder> <compmd-lsp>
;;
;; It exits 0 when everything holds, else 1, saying what didn't.

;;; Code:

(require 'eglot)
(require 'imenu)

(defvar compmd-check--failures 0 "How many checks failed.")

(defun compmd-check (holds what)
  "Say whether WHAT HOLDS, counting it if not."
  (princ (format "%s %s\n" (if holds "ok  " "FAIL") what))
  (unless holds (setq compmd-check--failures (1+ compmd-check--failures))))

(defun compmd-check--wait (predicate)
  "Wait up to 20 seconds for PREDICATE to hold; whether it did."
  (let ((until (+ (float-time) 20)) held)
    (while (and (not (setq held (funcall predicate))) (< (float-time) until))
      (accept-process-output nil 0.05))
    held))

(defun compmd-check--faces-at (position)
  "The faces at POSITION, as a list."
  (let ((face (get-text-property position 'face)))
    (if (listp face) face (list face))))

(defun compmd-check--drawn (line)
  "The drawing's overlays on LINE, counted from 0, in the current buffer."
  (save-excursion
    (goto-char (point-min))
    (forward-line line)
    (seq-filter (lambda (overlay) (overlay-get overlay 'compmd-ts-drawing))
                (overlays-in (line-beginning-position) (line-end-position)))))

(defun compmd-check--drawn-p (line property value)
  "Whether an overlay of the drawing on LINE has PROPERTY, a string equal to VALUE."
  (seq-some (lambda (overlay) (equal (substring-no-properties (or (overlay-get overlay property) "")) value))
            (compmd-check--drawn line)))

(defun compmd-check--face-of (line property)
  "The face of the string of PROPERTY on LINE's overlays, if one has it."
  (seq-some (lambda (overlay) (let ((text (overlay-get overlay property))) (and text (get-text-property 0 'face text))))
            (compmd-check--drawn line)))

(defun compmd-check--at-line (line)
  "Put the cursor on LINE, counted from 0, and draw again, as a moving cursor does."
  (goto-char (point-min))
  (forward-line line)
  (compmd-ts-drawing-draw))

(let* ((here (file-name-directory (directory-file-name (file-name-directory load-file-name))))
       (grammars (expand-file-name (pop command-line-args-left)))
       (server (expand-file-name (pop command-line-args-left)))
       (folder (make-temp-file "compmd-emacs-" t))
       (document (expand-file-name "notes.comp.md" folder)))
  ;; What an installed package has before a `.comp.md' file is opened: its autoloads alone.
  (let ((autoloads (expand-file-name "compmd-ts-autoloads.el" folder)))
    (loaddefs-generate here autoloads)
    (load autoloads nil t)
    (require 'treesit)
    (compmd-check (and (not (featurep 'compmd-ts-mode))
                       (seq-every-p (lambda (language) (assq language treesit-language-source-alist))
                                    '(compmd compmd-inline cel)))
                  "the grammars' recipes come with the package's autoloads, before the mode is loaded"))
  (add-to-list 'load-path here)
  (load (expand-file-name "compmd-ts-mode.el" here) nil t)
  ;; A Markdown mode, when none is installed: the drawing's Markdown buffers are markdown-mode's or markdown-ts-mode's.
  (unless (fboundp 'markdown-mode)
    (define-derived-mode markdown-mode text-mode "Markdown"))
  (setq treesit-extra-load-path (list grammars))
  ;; Emacs 31 runs Flymake's backends only on trusted content: the check's own documents are.
  (setq trusted-content :all)
  ;; A CompMD project, which the mode tells project.el to find by its configuration.
  (with-temp-file (expand-file-name "compmd.config.json" folder) (insert "{}\n"))
  ;; A component its project doesn't have (F002), an interpolation, an expression and a definition.
  (with-temp-file document
    (insert "---\ntitle: Harbour notes\n---\n\n# {{md.doc.title}}\n\n"
            "::: nowhere {wide=(1 + 2)}\nThe tide is :mark[in].\n::: /nowhere\n\n"
            "```compmd component=tide\nparams:\n  level: number\n---\nThe tide is {{level}} metres.\n```\n\n"
            "```compmd function=depth\nparams:\n  level: number\nreturns: number\n---\nlevel * 2.0\n```\n"))
  (find-file document)
  (compmd-check (eq major-mode 'compmd-ts-mode) "a .comp.md file is in compmd-ts-mode")
  (compmd-check (treesit-parser-list) "the compmd parser is made")
  ;; As full paths: project.el abbreviates a root under the home folder (`~/…'), as a CI runner's temporary folder is.
  (compmd-check (equal (expand-file-name (project-root (project-current))) (file-name-as-directory folder))
                "the project is the configuration's folder")
  (font-lock-ensure)
  (cl-flet ((face-at (text offset face what)
              (goto-char (point-min))
              (search-forward text)
              (let ((faces (compmd-check--faces-at (+ (match-beginning 0) offset))))
                (compmd-check (memq face faces) (format "%s is %s%s" what face (if (memq face faces) "" (format ", not %S" faces)))))))
    (face-at "nowhere {" 0 'font-lock-type-face "a container's name")
    (face-at "wide=" 0 'font-lock-property-name-face "a param's name")
    (face-at "md.doc.title" 0 'font-lock-variable-use-face "an interpolation's path (compmd-inline, embedded)")
    (face-at "mark[" 0 'font-lock-type-face "an inline component's name (compmd-inline, embedded)")
    (face-at "1 + 2" 0 'font-lock-number-face "an expression's number (cel, embedded)")
    (face-at "tide\n" 0 'font-lock-type-face "a definition's name")
    (face-at "depth\n" 0 'font-lock-function-name-face "a function's name")
    (face-at "2.0\n" 0 'font-lock-number-face "a function body's number (cel, embedded)"))
  (let ((index (imenu--make-index-alist t)))
    (compmd-check (assoc "Container" index) "Imenu lists the containers")
    (compmd-check (assoc "Heading" index) "Imenu lists the headings"))
  (outline-minor-mode)
  (goto-char (point-min))
  (outline-next-heading)
  (compmd-check (looking-at-p "# ") "the outline goes to the heading")
  (outline-next-heading)
  (compmd-check (looking-at-p "::: nowhere") "and on to the container")
  (outline-minor-mode -1)

  ;; The preview's browser, a program that does nothing: `true', which Windows doesn't have, so there a script of the
  ;; check's own that writes nothing and reads nothing, since it shares the server's standard streams.
  (let ((browser (if (eq system-type 'windows-nt)
                     (let ((script (expand-file-name "browser.cmd" folder)))
                       (with-temp-file script (insert "@exit /b 0\r\n"))
                       script)
                   "true")))
    (setq-default eglot-workspace-configuration `(:compmd (:preview (:browser ,browser)))))
  (setq eglot-server-programs `((,compmd-ts-lsp-modes compmd-ts-server ,server "--stdio")))
  (eglot compmd-ts-lsp-modes (project-current) 'compmd-ts-server (list server "--stdio") '("compmd" "markdown" "markdown"))
  (let ((managed (compmd-check--wait #'eglot-current-server)))
    (compmd-check managed "compmd-lsp starts through Eglot"))
  (compmd-check (equal (plist-get (plist-get (plist-get (eglot-client-capabilities (eglot-current-server)) :experimental) :compmd) :drawing)
                       '(:primitives ["hide" "replace" "insert" "line" "prefix" "style" "block"] :refreshSupport t))
                "the client says it draws all seven primitives, and takes refreshes")

  ;; The drawing: the server's plan, drawn by overlays, giving way on the cursor's line.
  (compmd-check (compmd-check--wait (lambda () compmd-ts-drawing-mode)) "the buffer is drawn: compmd-ts-drawing-mode is on")
  (compmd-check (compmd-check--wait #'compmd-ts-drawing--covered-p)
                "the drawn plan covers the lines shown: with no window, every line")
  ;; A request that never answers: what the drawn plan covers stays as it was, so the next look asks again.
  (let ((covered compmd-ts-drawing--covered))
    (cl-letf (((symbol-function 'jsonrpc-async-request) #'ignore))
      (setq compmd-ts-drawing--covered nil)
      (compmd-ts-drawing-request))
    (compmd-check (null compmd-ts-drawing--covered) "a request that doesn't answer covers nothing")
    (compmd-ts-drawing-request)
    (compmd-check (compmd-check--wait (lambda () (equal compmd-ts-drawing--covered covered)))
                  "and the next one that answers covers the lines again"))
  ;; Eglot shows a buffer's inlay hints by a mode of its own, and the server counts them in a table's cells.
  (cl-flet ((asked-p ()
              (let (asked)
                (cl-letf (((symbol-function 'jsonrpc-async-request)
                           (lambda (_server _method params &rest _) (setq asked (plist-get params :inlayHints)))))
                  (compmd-ts-drawing-request))
                asked)))
    (compmd-check (eq (asked-p) t) "a request says the buffer shows inlay hints, as Eglot shows them")
    (eglot-inlay-hints-mode -1)
    (compmd-check (eq (asked-p) :json-false) "and that it doesn't, once they are switched off")
    (compmd-check (timerp compmd-ts-drawing--timer) "which asks for the plan again")
    (eglot-inlay-hints-mode 1))
  (compmd-check (compmd-check--wait (lambda () (compmd-check--at-line 7) (compmd-check--drawn-p 4 'display "H1")))
                "a heading's # is shown as its level, H1")
  (compmd-check (eq (compmd-check--face-of 4 'display) 'compmd-ts-heading-marker) "set back, in compmd-ts-heading-marker")
  (compmd-check (and (compmd-check--drawn-p 7 'line-prefix "│ ") (compmd-check--drawn-p 7 'wrap-prefix "│ ")
                     (not (compmd-check--drawn-p 6 'line-prefix "│ ")))
                "a container's lines have its gutter, wrapped rows too, its opener none")
  (compmd-check (and (seq-some (lambda (overlay) (eq (overlay-get overlay 'face) 'compmd-ts-component)) (compmd-check--drawn 6))
                     (not (seq-some (lambda (overlay) (or (overlay-get overlay 'display) (overlay-get overlay 'invisible)))
                                    (compmd-check--drawn 6))))
                "its opener is as written, its name in compmd-ts-component")
  (compmd-check (seq-every-p #'facep '(compmd-ts-heading-1 compmd-ts-heading-6 compmd-ts-container-border compmd-ts-param))
                "each style has its face")
  (compmd-check (seq-some (lambda (overlay) (overlay-get overlay 'cursor-sensor-functions))
                          (save-excursion (goto-char (point-min)) (forward-line 4) (overlays-at (point))))
                "the heading's line has a sensor, which draws again as the cursor comes and goes")
  (compmd-check--at-line 4)
  (compmd-check (not (compmd-check--drawn-p 4 'display "H1")) "the heading gives way while the cursor is on its line")
  (compmd-check--at-line 7)
  (compmd-check (compmd-check--drawn-p 4 'display "H1") "and is drawn again when the cursor leaves")
  (compmd-check (compmd-check--wait
                 (lambda ()
                   (seq-some (lambda (diagnostic) (string-search "unknown component `nowhere`" (flymake-diagnostic-text diagnostic)))
                             (flymake-diagnostics))))
                "the unknown component is diagnosed (F002)")
  (when-let* ((server (eglot-current-server)))
    (let* ((uri (eglot-path-to-uri document))
           (origin '(:line 0 :character 0))
           (actions (jsonrpc-request server :textDocument/codeAction
                                     `(:textDocument (:uri ,uri) :range (:start ,origin :end ,origin) :context (:diagnostics [])))))
      (compmd-check (seq-some (lambda (action) (equal (plist-get action :title) "Open preview")) actions)
                    "Open preview is a code action"))
    (compmd-check (condition-case nil (progn (compmd-ts-preview) t) (error nil)) "compmd-ts-preview runs the server's command")
    (let* ((url (jsonrpc-request server :workspace/executeCommand
                                 `(:command "compmd.preview" :arguments [,(eglot-path-to-uri document)])))
           (page (and (stringp url) (string-match-p "\\`http://127\\.0\\.0\\.1:[0-9]+/[0-9a-f]+/[0-9]+/files/" url)
                      (url-retrieve-synchronously url t t 20))))
      (compmd-check (and page (with-current-buffer page (goto-char (point-min)) (looking-at "HTTP/1\\.[01] 200")))
                    "compmd.preview serves the page"))
    ;; A Markdown file, which the same server serves and draws as plain Markdown: its ::: is text, not a container.
    (let ((markdown (expand-file-name "notes.md" folder)))
      (with-temp-file markdown
        (insert "# Notes\n\n::: box\nText.\n::: /box\n\n| Tide | Time |\n| --- | ---: |\n| Low | 12:30 |\n\n"
                ;; Wider than the 80 columns of a buffer with no window, which wraps.
                "| Harbour | What to bring |\n| --- | --- |\n"
                "| North pier | A long rope, two fenders, a tide table for the week and something warm to drink on the way back |\n"))
      (find-file markdown)
      (markdown-mode)
      (compmd-check (eq (eglot-current-server) server) "a markdown-mode buffer has the same server")
      (compmd-check (compmd-check--wait (lambda () (compmd-check--at-line 3) (compmd-check--drawn-p 0 'display "H1")))
                    "a Markdown buffer is drawn too")
      (compmd-check (not (compmd-check--drawn-p 3 'line-prefix "│ ")) "and its ::: is text, with no gutter")
      (compmd-check (and (compmd-check--drawn-p 6 'before-string " ") (compmd-check--drawn-p 8 'before-string " ")
                         (compmd-check--drawn-p 7 'display "├──────┼───────┤"))
                    "an unaligned table's cells are padded, and its delimiter row drawn at the columns' widths")
      (let* ((block (seq-find (lambda (overlay) (overlay-get overlay 'display)) (compmd-check--drawn 10)))
             (rows (and block (split-string (substring-no-properties (overlay-get block 'display)) "\n" t))))
        (compmd-check (and block (= (overlay-start block) (save-excursion (goto-char (point-min)) (forward-line 10) (point)))
                           (= (overlay-end block) (point-max)))
                      "a table wider than the window is drawn as a block over its lines")
        (compmd-check (and (> (length rows) 3) (seq-every-p (lambda (row) (<= (string-width row) 80)) rows)
                           (string-search "fenders" (string-join rows "\n")))
                      (format "laid out to fit the window's 80 columns, its long cell wrapped: %S" rows))
        (compmd-check--at-line 11)
        (compmd-check (not (seq-some (lambda (overlay) (overlay-get overlay 'display)) (compmd-check--drawn 10)))
                      "and shown as written while the cursor is in it")))
    (eglot-shutdown server))

  ;; A folder that gets its configuration while its server runs, as the quick fix on an import gives it one.
  (let* ((plain (make-temp-file "compmd-emacs-plain-" t))
         (open (lambda (name)
                 (let ((file (expand-file-name name plain)))
                   (with-temp-file file (insert "# Notes\n"))
                   (find-file file)))))
    (funcall open "first.comp.md")
    (eglot compmd-ts-lsp-modes (eglot--current-project) 'compmd-ts-server (list server "--stdio") '("compmd" "markdown" "markdown"))
    (compmd-check--wait #'eglot-current-server)
    (let ((running (eglot-current-server)))
      (with-temp-file (expand-file-name "compmd.config.json" plain) (insert "{}\n"))
      (funcall open "second.comp.md")
      (compmd-check (and running (eq (eglot-current-server) running) (eglot-managed-p))
                    "a file opened once its folder has a configuration has the folder's server")
      (compmd-check (compmd-check--wait #'compmd-ts-drawing--covered-p) "and is drawn")
      (funcall open "third.md")
      (markdown-mode)
      (compmd-check (and running (eq (eglot-current-server) running)) "and so has a Markdown file")
      (when running (eglot-shutdown running))
      (compmd-check (null (compmd-ts-server--of-folder plain)) "and none is left once it is shut down")))

  (compmd-check (equal (compmd-ts--expected-sum "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef  compmd-lsp-0.12.0-aarch64-apple-darwin\n"
                                                "compmd-lsp-0.12.0-aarch64-apple-darwin")
                       "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef")
                "a release binary's sum is read from SHA256SUMS")
  (compmd-check (string-match-p "\\`compmd-lsp-1\\.2\\.1-\\(aarch64\\|x86_64\\)-" (compmd-ts--lsp-binary-name "1.2.1"))
                "the release binary for this platform is named as the release names it")
  (compmd-check (null compmd-ts-lsp-version) "the latest release is downloaded unless a version is set")
  (let ((name (compmd-ts--lsp-binary-name "1.3.0"))
        (sum "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"))
    (compmd-check (equal (compmd-ts--version-in-sums (concat sum "  compmd-lsp-1.3.0-riscv64-unknown-linux-musl\n"
                                                             sum "  " name "\n" sum "  SHA256SUMS.sig\n"))
                         "1.3.0")
                  "the latest release's version is read from its SHA256SUMS, by this platform's binary")
    (compmd-check (null (compmd-ts--version-in-sums (concat sum "  " name ".old\n")))
                  "and a name that only starts as this platform's binary is no match"))

  (if (> compmd-check--failures 0)
      (progn (princ (format "%d failed\n" compmd-check--failures)) (kill-emacs 1))
    (princ "all hold\n")
    (kill-emacs 0)))

;;; check.el ends here
