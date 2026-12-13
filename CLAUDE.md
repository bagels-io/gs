# gs

Read BRIEF.md first — it is the handoff brief from the session that created
this project: what we're building and which decisions are already made.

Port for testing: 3268. If you need to run the app to check your work,
start it on this port (e.g. `PORT=3268 npm run dev`) so it can't clash with another project. To
open it from another device, also set `GS_DEV_ORIGINS` to the hostname you
use to reach this machine. The
reaper stops a test server left running for 30+ minutes while you're idle.
