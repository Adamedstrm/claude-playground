# API Studio

A browser-based workspace for building API requests and working with JSON. It generates cURL commands and formats, minifies and validates JSON. Everything runs in the page: there is no backend and no dependencies, and **requests are never sent**.

All example data is fictional. The sample API uses the reserved `.example` domain, which never resolves.

## Preview

API Studio is static HTML, CSS and JavaScript. Use either option.

**Open the file directly.** Double-click `index.html`, or open it from your browser's File menu. No build step or server is needed.

**Serve it locally.** Some browsers limit clipboard access on `file://` pages. API Studio falls back to an older copy method there, but a local server gives the most reliable copy behaviour:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>. To open the JSON tools directly, use <http://localhost:8000/#json>.

## Features

### Request builder

- **Methods:** GET, POST, PUT, PATCH and DELETE. The selected method colours the request bar and the copy button.
- **Params:** a key/value table for query parameters. Untick a row to leave it out without deleting it. If you paste a URL that contains `?key=value`, the parameters move into the table.
- **Headers:** a key/value table that suggests common header names. Invalid names, such as names with spaces or a trailing colon, are flagged on the row and left out of the command.
- **Body:** None, JSON, Text or Form (URL-encoded). The JSON editor has line numbers, live validation, Format and Minify.
- **cURL command:** updates as you type. Options:
  - *Line breaks*: split the command over several lines with `\`.
  - *Long flags*: use `--request` and `--header` instead of `-X` and `-H`.
  - *Compact JSON*: minify the JSON body in the command.
- **Checks:** the cURL panel lists problems and notes, each with a **Show** link to the field. For example: an invalid JSON body, a body on a GET request, or a `Content-Type` header that was added automatically.
- **Examples:** six requests for a fictional freight API, *Lumen Freight*, in the sidebar.

### JSON tools

- **Format** with 2 spaces, 4 spaces or tabs. **Minify**. **Sort keys** alphabetically.
- **Validate as you type.** Errors give the line and column, a plain-language message and a hint on how to fix it. The line is marked in the editor, and **Go to error** moves the cursor there. The validator recognises common mistakes: trailing commas, single quotes, unquoted keys, comments, missing commas, `True` and `undefined`, leading zeros and unclosed brackets.
- **Faithful output.** A purpose-built parser keeps numbers exactly as written, so `90071992547409931234` is not rounded. Key order is kept unless you sort keys, and duplicate keys produce a warning.
- **Copy**, **Use as input** and **Clear**. The sidebar has valid and broken samples to try.

### General

- **Copy to clipboard** with a confirmation on the button and a toast message.
- **Autosave.** Your current request and JSON input are kept in `localStorage`, in this browser only.
- **Keyboard support:**
  - <kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>Enter</kbd> copies the cURL command in the request builder, and formats JSON in the JSON tools.
  - <kbd>Tab</kbd> indents in code editors and <kbd>Shift</kbd> + <kbd>Tab</kbd> outdents. Press <kbd>Esc</kbd> first to move focus out of the editor with <kbd>Tab</kbd>.
  - Use the arrow keys to move between tabs.
- **Responsive layout** down to phone widths. Reduced-motion preferences are respected.

## Project structure

```
index.html          Markup for both workspaces
css/styles.css      Theme, layout and components
js/json-engine.js   JSON parser with exact error positions, formatter and highlighter
js/curl.js          cURL builder: URL and header checks, shell quoting
js/app.js           UI: editors, tabs, sidebar, clipboard and autosave
tests/engine.test.js  Unit tests for the JSON and cURL engines
```

`json-engine.js` and `curl.js` contain no DOM code. They work in the browser and in Node.

## Tests

The engine tests need only Node.js:

```bash
node tests/engine.test.js
```

## Browser support

Current versions of Chrome, Edge, Firefox and Safari.
