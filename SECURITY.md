# Security

## Reporting a vulnerability

Please report privately, not in a public issue:

- **GitHub:** use **Report a vulnerability** on this repository's **Security** tab.
- **Email:** support@joytruepath.com, with "security" in the subject.

Include the version you run, the tool and arguments involved, and what you observed. We will confirm we have your report, keep you updated, and credit you in
the changelog unless you ask us not to.

Supported versions: the latest `0.3.x` release.

## What this server is trusted to do

`@truepathpdf/mcp-server` is a **local stdio server**. Your MCP client (Claude Desktop, Cursor,
Codex, …) starts it as a child process and is the only thing that can call its tools. It opens
no network port and makes no network connection.

The tools act **as you**, with your own file permissions, on the paths your client gives them:

- The reading tools (`get_info`, `extract_text`, `search`, and the source of every other tool)
  read any file you can read.
- The writing tools (`split`, `merge`, `pages`, `to_images`, `extract_images`) write wherever
  they are told to, creating the directories they need. An absolute `outputDir` or `outputPath`
  anywhere you can write is the intended use.

So anyone who can call these tools can read and write your files as you. That is fine for your
own MCP client, and it is why the server must not be exposed to anyone else. **Do not put it
behind an HTTP bridge, a tunnel or any other network transport.** This package does not ship one,
and doing so hands your file system to whoever can reach it.

## What the server does guarantee

- **A call that fails on its input leaves nothing behind.** Each writing tool reads and validates
  its source PDF(s) and arguments first, and creates an output directory only when it is about to
  write into it (since 0.3.3).
- **Generated files land in the directory you named.** `basename` is a file-name stem: a `/` or `\`
  in it is refused, and every generated path is checked to sit directly inside the output
  directory (since 0.3.3).
- **PDFs are treated as untrusted input.** PDF.js scripting is never enabled, and PDF.js advisories
  are taken as soon as they are published (see 0.3.2 in the [changelog](CHANGELOG.md)).
