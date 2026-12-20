# Fog Over the Commons · Case Studio

Open [the editor](public/index.html) directly in Chrome or Edge. The five guests, four motives, four weapons and five shared rooms are drawn from the Donnelly case. Custom options support additional names and categories.

**Save draft** keeps a working copy, including unfinished fields, in this browser on this device. Switching browser profiles or changing from a local file to a hosted address creates a separate library. Download a JSON backup before moving or clearing browser data. **Import JSON** opens a brief or full playable case as a separate draft. Importing never writes to the game folder.

**Download JSON** writes a completed author brief such as `case_02.brief.json`. **Copy prompt** includes both the instructions and the brief. Paste it into the game's Codex workspace for expansion. Review the selected case ID against the actual game folder before creating a new file. The editor reserves case 01 and suggests the first unused number in its own library.

The `fog-case-brief/v1` format uses the game's five solution IDs. `labels` retains display names, including custom entries. `motivation` is private author material. Write the public case description separately during expansion. Keep downloaded briefs outside the playable catalogue and outside `public/`.

## Refine a generated case

1. Import the generated `case_02.json`. The cover changes to **Playable case**. The description here is visible to players. Keep spoilers in author context.
2. Select a section, then a record. Expand nested headings to edit schedules, dialogue branches, dossier facts and interviews. Keep IDs stable. Changes to a solution or ID do not rewrite related references or dialogue. **Edit JSON** lets you add or remove records or change custom fields.
3. Use **Check case** for basic consistency checks. You can save unfinished work. **Download JSON** exports the complete case including unknown fields, with indentation normalized. Back up the original before replacing any file.
4. Use **Copy prompt** and paste it with your revision request into the game workspace, or attach the downloaded JSON. Run the game’s CaseValidator and check a timed route before adding the case to the catalogue.

## Shared case library

Both invited accounts see and edit the same Firestore cases. Open My cases to load a shared case or copy one of your previous browser drafts into the library. A save updates the current document. If another editor saved first, download your copy before reopening the shared version. Deletion affects both accounts. Keep exported backups.

1. Fill out a case brief. Save brief stores it without using Codex. The second editor can choose Request generation. The owner sees pending requests in My cases and can select Approve & generate to review the brief, then Generate with my subscription, or Return to draft. Pending requests do not run automatically. Only the project owner can select Save & generate directly. Confirm to queue a generation on this PC. The brief, including private notes, the current project-knowledge skill, a reference case and CaseValidator are sent to the signed-in Codex account.
2. Keep this PC online with the worker running. You can close the tab. Reopen My cases later to check progress or cancel a pending result. Cancellation prevents a late result overwriting the brief but cannot refund usage. Failures leave the brief available for manual retry. If an active run was interrupted, cancel its pending result before retrying.
3. The returned case replaces the working payload in the same document. Copy brief opens the original brief as a new unsaved copy. A complete case with a validation issue is marked for review. Check the solution and playtest a timed route even after a successful structural check.
4. Select Phone calls, choose a call, then choose Anonymous, Gore, Hash, Kilt, Nux or another name. Update dialogue to suit the caller. Kilt can help in Studio cases despite the older anonymous-only guidance. This does not change the game's existing Donnelly case.
5. Save changes updates Firestore without a model call. Download JSON exports only the current playable object. No metadata, brief or game catalogue updates are included.

## Local worker

In this directory run .\start-worker.ps1 from PowerShell after a restart. The launcher checks the local ChatGPT login, Firebase CLI owner and Godot, then starts a hidden Node process. No Windows startup entry is installed. Check worker.log and worker-error.log. To stop it, check the PID in worker.log against the running worker.cjs command and use Stop-Process -Id with that PID. Only run one copy. It polls Firestore every 20 seconds while idle. Set STUDIO_CODEX or STUDIO_GODOT to override executable paths if installations move.

The worker claims a queued document by update time and writes only if its claim remains current. Its fixed Codex invocation uses stdin, ChatGPT login, an ephemeral read-only workspace and no shell tools. Only the local worker uses Firebase CLI credentials. Generation cannot change game files. The model is invoked once per claimed request. Cases are serialized as JSON strings to preserve nested arrays. Each case has a limit of 800,000 UTF-8 bytes and a brief limit of 16,000 bytes.

## Firebase Hosting

[Case Studio](https://fog-case-studio-5dc38531.web.app/) uses Google sign-in and the default Firestore database. Only hosted/ is public. Never deploy public/ directly. It contains the offline editor. The authenticated editor loads private/editor from Firestore after a server access check. The login page and shared design assets are publicly downloadable.

The two Google addresses must match firestore.rules and have enabled set to true in users/{lowercase email}. To revoke access, set enabled to false in the Firebase console. Clients cannot change or list memberships. Each invited account can read its own membership for revocation updates. Disabled users may still appear in Firebase Authentication. Access controls cannot recall copies already downloaded.

Only legacy browser drafts are local. Earlier local drafts remain in the old browser storage key fog.caseStudio.v1. Local storage is unencrypted. Use separate browser profiles on shared devices.

From case-studio/ with Node 22 and the project owner's Firebase CLI login, run npm ci, node build.cjs, node test-deploy.cjs and node deploy.cjs --deploy. This publishes rules, private editor and login assets to the pinned project. Keep .studio-project outside hosted/. Do not rerun initial seeding. The publishing helper uses the pinned Firebase CLI's local account library.

Run node test-live.cjs for signed-out live checks. With Java 21 use npx -y firebase-tools@14.27.0 emulators:exec --only firestore --project demo-case-studio "node test-rules.cjs" and repeat with test-gate.cjs for simulated identities in Chrome.

## Verification

Run `node test-deploy.cjs` to simulate deployment with no network calls. Run `node test.cjs` from the workspace copy with Chrome installed. Set the CHROME environment variable to select a different executable. The test compares the editor options with the current game, then tests a temporary copy in a fresh browser profile. It captures the download payload and clipboard text inside that test copy.