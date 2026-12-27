# Contributing

Bug reports and pull requests are welcome.

1. Load the `extension` folder in Chrome as described in the [README](README.md#install). After a change, click the reload arrow in `chrome://extensions` and refresh the site's tab.
2. Run the tests with `node --test`. There is nothing to install and no build step.
3. Try your change on every site it touches, logged in, and say in the pull request what you tried.

Please keep to these rules:

- **Original files only.** Never re-encode media or fall back to a smaller size without telling the user.
- **Saved means saved.** Mark something as saved only after Chrome reports the download complete.
- **No dependencies, no server, no tracking.**

To add a site, write a file with a `findMedia()` function like the one in `extension/pixiv.js`, list it in `manifest.json`, and add its media server to `HOSTS` in `background.js`.
