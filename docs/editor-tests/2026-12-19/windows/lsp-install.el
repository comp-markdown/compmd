;;; lsp-install.el --- CMD-792's check: compmd-ts-lsp-install on Windows  -*- lexical-binding: t; -*-

;; emacs --batch -l lsp-install.el <the mode's folder> <a new folder to install into>
;;
;; With npm's folder taken out of `exec-path', so no `compmd-lsp' is on it: downloads the latest release's server
;; into the new folder, runs it, and asks the mode for Eglot's command.

(let ((mode (expand-file-name (pop command-line-args-left)))
      (folder (expand-file-name (pop command-line-args-left))))
  (add-to-list 'load-path mode)
  (require 'compmd-ts-mode)
  (setq exec-path (seq-remove (lambda (path) (string-match-p "npm" path)) exec-path))
  (setq compmd-ts-lsp-install-directory folder)
  (princ (format "on exec-path before: %S\n" (executable-find "compmd-lsp")))
  (let ((installed (compmd-ts-lsp-install)))
    (princ (format "installed: %s\n" installed))
    (princ (format "it says: %s" (with-output-to-string
                                   (call-process installed nil standard-output nil "--version"))))
    (princ (format "Eglot's command: %S\n" (compmd-ts--lsp-program)))))
