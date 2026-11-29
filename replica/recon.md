# Recon notes

Following the `replica-recon` → `replica-design` → `replica-build` → `replica-brand` method from
[replica-skill](https://github.com/Jakeschincariol/replica-skill): rebuild what the reference does,
clean-room, with our own code, words, colours and assets.

## Tools reviewed

| Tool | What it is | Used? |
| --- | --- | --- |
| replica-skill | Claude skills for rebuilding an app's features and flows, clean-room | Yes, as the method |
| reverse-api-engineer | Captures a site's network traffic and writes an API client | No. Its job is copying a site's private API calls, which the clean-room rules exclude, and edunexttech.com's portal is behind a login |
| rea | MCP for reverse engineering binaries (Ghidra etc.) | No. Nothing here is a binary |

## Reference: edunexttech.com

The public page is Edunext's school ERP **login portal** (read once from public pages only). Pattern studied:

- Login card: user ID, password, error area, sign-in button
- Parent helpline with phone, email and hours
- App store badges and a "school code" line for the mobile app
- Social links and a user-guide link
- Image slider of school highlights
- "Install the app" prompt on phones
- Behind the login: student information, attendance, homework, fees and school updates

## What we built from it (features.csv in prose)

| Feature | Reference | Ours |
| --- | --- | --- |
| Login card | yes | yes, with Parent / Student / Staff tabs |
| Helpline block | yes | yes |
| App badges + school code | yes | yes (links are placeholders) |
| Highlight slider | yes | yes, text slides, no copied images |
| Install prompt | yes | yes (phones only, remembered when dismissed) |
| Attendance, homework, fees, updates | yes (behind login) | yes, demo data |
| Results, timetable, profile | likely | yes |
| Staff ERP (attendance marking, marks, fees desk, notices, leave) | not public | yes, added at the user's request |
| Public school website | no | yes, added at the user's request |

Nothing was copied: no HTML, CSS, scripts, images, logos or text from the reference. Colours
(`#14325c` navy, `#d4a72c` gold) and the crest are our own; the reference's brand colour was not used.
