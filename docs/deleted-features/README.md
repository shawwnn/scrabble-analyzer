# Deleted features

This directory records removed features and the Git commits that still contain
their implementations. The records help locate code if a feature is needed again.

## Retrieve a feature

1. Open the feature's Markdown record and check its recovery commit and file list.
2. Inspect a file with `git show <commit>:<path>`.
3. To restore selected files into your working tree, run
   `git restore --source=<commit> -- <path>`. Review existing changes first,
   since this replaces the selected working-tree files.
4. Reconnect the route, navigation, styles, and other integrations described in
   the record as needed. Review the restored code against the current app and
   run the relevant tests.

## Add or update a record

Create one Markdown file per feature in this directory, using a descriptive
kebab-case filename. Record the feature name, removal date, full Git commit hash
that contains the feature before removal, relevant paths and integration points,
and any restoration notes. Verify the commit with `git show <commit>:<path>`.
Keep records concise and update the existing file if more recovery information
becomes available. Add a link to the record under the index below.

## Index

- [Interview Prep](interview-prep.md)
