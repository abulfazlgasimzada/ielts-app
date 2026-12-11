# Phase 1 follow-ups

Small issues found in review and left for later phases. None of them blocks Phase 1.

- Parked minors: electron-builder.yml template leftovers (extendInfo, publish example.com, linux) → clean in Phase 4 packaging; .prettierignore stale entries; package.json license field; test:e2e placeholder fails until T15.
- Task 4: minor (deferred): settings.set read-modify-write not serialized (single window, low risk)
- Task 4: minor (deferred): rollback rename failure hides original error
- Task 5: minor (deferred → Phase 2 updater rework for streamed audio): rm in finally can throw and discard report; mkdtemp outside try; text()/arrayBuffer() body errors misreported; no temp-cleanup test; no body size limit
- Task 7: minor (deferred → polish task): double toast on double failure; Segmented unreachable by Tab when value matches nothing; tests use clearAllMocks
- Task 8: minor (deferred): openExternal allows github.com/wdest/../x (still github.com); failed name blur save not retried
- Task 10: minor (accepted): performance.now may pause during macOS sleep → exam timer pauses while asleep; acceptable (spec: timer stops only when closed — lenient side)
- Task 10: minor (deferred): pushNow could be overwritten by an older in-flight write; no regression test for "answer after ticks saves current remainingMs"
- Task 11: minor (deferred → polish): split ids grow; overlapping 2nd note has no marker; <mark> needs role=button + Space; menu right-edge clamp
- Task 13: minor (deferred → polish): "Passage" label hardcoded; ResultsList no cancelled guard; weak count-up test
- Visual polish pass: icons, app name/brand mark in the sidebar, richer cards and empty states.
