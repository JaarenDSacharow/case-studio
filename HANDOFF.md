# Case Studio handoff

The dedicated project fog-case-studio-5dc38531 is live with Google sign-in and Firestore access checks. See README.md for deployment, membership and verification. Keep .studio-project. Only deploy hosted/ through node deploy.cjs --deploy. Never redeploy the former public editor or an older ZIP. The offline editor remains in public/ for local use.

Hosted drafts and generated cases share the cases collection. See README.md for the owner-only Codex worker and offline drafts. Run Godot CaseValidator and test a timed solution before publishing any playable case.
