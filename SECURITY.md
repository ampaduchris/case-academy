# Security policy

## Reporting a vulnerability

Use GitHub private vulnerability reporting: the "Report a vulnerability" button on the Security tab of this repository, at https://github.com/ampaduchris/case-academy/security/advisories/new. Please do not open a public issue for a vulnerability.

## Scope

This is a static web app with no server code. A visitor's optional model key is held in the browser only. A way to send that key, or any session data, to an origin the visitor did not choose is a vulnerability. The key goes only to the provider the visitor picks, and the built page sets a content security policy that blocks other origins.

## Supported versions

Only the latest published version.
