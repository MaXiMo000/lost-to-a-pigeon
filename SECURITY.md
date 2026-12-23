# Security

## Report a problem

Please report security problems privately, through **Report a vulnerability** on the Security tab of this repository, and not in a public issue. Say what you found, how to repeat it, and what someone could do with it.

## How the site is protected

- **Fair play.** Matches are played on the server. It never sends the answer before the last choice of a round, a move that was made cannot be changed, and every round is committed to with a hash before the match starts.
- **Results.** Shared results carry a signature that only the server can make.
- **Requests.** Input is checked for type, size and shape. Requests are limited for each network, and slow or stalled connections are closed.
- **The page.** A strict content security policy allows only the site's own scripts, styles and fonts, no other site can frame it, and text is never turned into markup.
- **Other sites.** When the pages and the server have different addresses, browsers only let the site's own pages read the server's answers.
- **Files.** Only the files of the site can be read. They are loaded once at the start, so no request reaches the disk.
- **Privacy.** There are no accounts, cookies or trackers, and nothing about players is stored.
- **Supply chain.** The site has no third-party packages and loads nothing from other sites.
