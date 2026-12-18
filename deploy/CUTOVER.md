# Cutover runbook (MIG-04)

Moves production from the old app (`cestaky-deployment`, MongoDB 3.6
`mongo3-sfset`, image `registry.instea.co/cestovne-prikazy`) to the new
Leaves app (this repository) in **one downtime window**, announced when it
starts. The old app and its database are stopped (scaled to 0) before the
new app takes the data, and **kept**: StatefulSet `mongo3-sfset` and PVC
`mongo3-pvc` stay with the data as of the freeze
([Keeping the old database](#keeping-the-old-database)); there is no
side-by-side run. Rollback scales the old stack back up and restores its
Ingress; if the old objects are gone by then, it redeploys the old manifests
(git tag `legacy-final`) and the old image (`cestovne-prikazy:0.1.0`) with
the final dump. Data written in the new app after the cutover is then lost
(accepted).

If the [preview](PREVIEW.md) at `https://cestaky2.instea.co` is running,
the new stack is already deployed with a copy of the data: follow
[`PREVIEW.md` › From preview to cutover](PREVIEW.md#from-preview-to-cutover)
for the changed steps 7, 8, 9, 12 and 14.

The public URL `https://cestaky.instea.co`, the `/cestaky` ingress prefix,
the attendance URL `GET /api/attendence/<year>/<month>` and the M2M
credentials do not change.

First-time setup of the new stack (Secrets, MongoDB 8, replica-set init
Job, app, ingress, Keel) is described once, in
[`README.md` › First-time setup](README.md#first-time-setup); this runbook
refers to it instead of repeating it.

## Contents

- [Roles](#roles)
- [Conventions](#conventions)
- [Decision log](#decision-log)
- [Before the window](#before-the-window)
- [Timing](#timing)
- [Runbook](#runbook)
- [Abort (before step 6)](#abort-before-step-6)
- [Rollback (after step 6)](#rollback-after-step-6)
- [Keeping the old database](#keeping-the-old-database)
- [Local rehearsal](#local-rehearsal)

## Roles

| Role              | Who                                                     | Does                                                                                                                                                            |
| ----------------- | ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Operator**      | `<operator>` (shell on the MicroK8s host, root on host) | Runs every command; keeps the decision log; copies files to the encrypted drive.                                                                                |
| **Product owner** | `<product owner>`                                       | Announces the window and its end; decides go/no-go (step 10), Abort and Rollback; signs in as admin in the smoke test (step 11).                                |
| **User**          | `<repository owner>`                                    | Repository tasks before the window: MIG-02 sign-off, merge of the manifests, release `v2.0.0`, tag `legacy-final`; signs in as a normal user in the smoke test. |

The M2M consumer owner (`<M2M consumer owner>`) is informed in steps 1
and 13 and confirms the first successful call after the cutover.

## Conventions

- All commands run on the MicroK8s host in namespace `default`, as in
  [`README.md`](README.md). Replace every `<…>`; never paste a secret value
  into this file, a ticket or a chat.
- Run the window in one shell without history (`set +o history`) and a
  terminal log that is **not** kept (some commands print credentials of the
  old database).
- The commands need **bash** (process substitution `<(…)`, `${var/…}`,
  `local`, job control `%1`). Run `bash` first if the login shell is
  another one.
- Variables used below. Run this block in **every** shell that runs a
  step (also the day after, step 14). `D` is the date of the window,
  written literally (not `date +%F`), so a later shell writes to the same
  folder:

  ```sh
  set +o history
  export D=<window date YYYY-MM-DD>          # e.g. D=2026-12-05; the same value in every shell
  export CUT="/opt/instea/cutover/$D"        # working directory on the host (personal data: mode 700)
  export REPO=/opt/instea/cestaky            # checkout of master at tag v2.0.0 (new manifests)
  export LEGACY=/opt/instea/cestaky-legacy   # checkout of tag legacy-final (old manifests and scripts)
  export DRIVE="<encrypted company drive>/cestaky-cutover-$D"   # mounted on the host
  sudo install -d -m 0700 -o "$USER" "$CUT" && cd "$CUT"
  ```

  Once, at the start of the window:

  ```sh
  git -C "$REPO" fetch --tags && git -C "$REPO" checkout v2.0.0
  git -C "$REPO" worktree add "$LEGACY" legacy-final
  ```

- **Encrypted drive** (`$DRIVE`): final dump, download archive,
  `SHA256SUMS`, counts (`counts-*.txt`), migration reports and the exported
  old objects (`old-objects/`: they hold the old passwords and the HMAC
  key, so they are kept **only** there; the host copy is deleted in
  step 14).
- **Ops folder** (private, not in git): `<ops folder>/cestaky-cutover/`
  (decision log, MIG-02 `decisions.csv` and sign-off, fix script, filled
  copies of the old scripts).

## Decision log

Every check result, count, timing and decision of the window goes to
`<ops folder>/cestaky-cutover/decision-log-$D.md` (private: it contains
record ids). Minimum entries: start and end time of each step; counts of
steps 4, 5, 8 and 9; dry-run vs. last rehearsal comparison; go/no-go
result and who decided; smoke test result; any deviation from this runbook
and why. The MIG-02 decisions file and sign-off note live in the same
folder.

## Before the window

| Done | Item                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Who                     |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| [ ]  | **MIG-02 signed off**: last rehearsal report has 0 errors, every warning code decided in `decisions.csv`, `migrated + skipped = source`; sign-off note (date, dump date, counts, parity result, approver) in the ops folder. Fixes decided as `fix-in-source-before-cutover` are written as one reviewed `mongosh` script (`<ops folder>/cestaky-cutover/fix-cestaky-legacy.js`) or there are none.                                                        | User, product owner     |
| [ ]  | **MIG-03 parity green** on the last rehearsal: zero `DIFF`, or every `DIFF` decided in the decision log; the M2M consumer owner's confirmation that it calls the endpoint server-side is in the parity report.                                                                                                                                                                                                                                             | Operator                |
| [ ]  | **Rehearsal of steps 4–11 and of the Rollback** with the anonymized dump ([Local rehearsal](#local-rehearsal)); timings copied into [Timing](#timing); the announced duration is based on them.                                                                                                                                                                                                                                                            | Operator                |
| [ ]  | **AVX check** on the VPS passed ([`README.md` › 1. Check the host CPU](README.md#1-check-the-host-cpu-avx)).                                                                                                                                                                                                                                                                                                                                               | Operator                |
| [ ]  | **New manifests merged** to `master` (`deploy/k8s/*.yml`, including `migrate-legacy-job.yml`).                                                                                                                                                                                                                                                                                                                                                             | User                    |
| [ ]  | **Image `registry.instea.co/cestovne-prikazy:2.0.0` built**: release PR `v2.0.0` merged (NFR-11), the release run pushed `:2.0.0`; `:latest` is still the old `0.1.0` (`PUSH_LATEST` unset, [`README.md` › Image tags before the cutover](README.md#image-tags-before-the-cutover)). Check: `docker pull registry.instea.co/cestovne-prikazy:2.0.0` on the host.                                                                                           | User                    |
| [ ]  | **Git tag `legacy-final`** created on the last commit of the old app (the one with `kubernetes/cestaky.yml`, `mongo3.yml`, `backup.cestaky.sh`, `restore.sh`; `193b89f` unless the old app changed since) and pushed: `git tag -a legacy-final <commit> -m "Old app before the MIG-04 cutover"` and `git push origin legacy-final`. Never moved or deleted.                                                                                                | User                    |
| [ ]  | **Old image kept**: `registry.instea.co/cestovne-prikazy:0.1.0` exists and no registry clean-up removes it. Its digest equals the running pod's image: `microk8s kubectl get pod -l app=cestaky -o jsonpath='{.items[0].status.containerStatuses[0].imageID}'` vs. `docker pull registry.instea.co/cestovne-prikazy:0.1.0` (digest line). If they differ, note the running digest in the decision log and use `cestovne-prikazy@<digest>` in the Rollback. | Operator                |
| [ ]  | **Old credentials at hand** (ops folder, not in git): the mongo3 root user (`microk8s kubectl exec <mongo3 pod> -- printenv MONGO_INITDB_ROOT_USERNAME MONGO_INITDB_ROOT_PASSWORD`) for the filled local copies of `kubernetes/backup.cestaky.sh` and `kubernetes/restore.sh` (`backup.cestaky.local.sh`, `restore.local.sh`, mode 700, outside the repository).                                                                                           | Operator                |
| [ ]  | **New secret values prepared**: SMTP, SSO and the **unchanged** M2M credentials (from the running old Deployment: `microk8s kubectl get deployment cestaky-deployment -o jsonpath='{.spec.template.spec.containers[0].env}'`), a new `JWT_ACCESS_SECRET`, Mongo passwords generated in the window ([`README.md` › 2. Create the Secrets](README.md#2-create-the-secrets)).                                                                                 | Operator                |
| [ ]  | **Maintenance snippet** `/etc/nginx/snippets/cestaky-maintenance.conf` written (step 1) and the `cestaky.instea.co` server block file located: `<nginx site file>`, e.g. `/etc/nginx/sites-enabled/cestaky.instea.co`. Not included yet.                                                                                                                                                                                                                   | Operator                |
| [ ]  | **Report directory of the migration Job** on the host: `sudo install -d -m 0700 -o 1000 -g 1000 /opt/instea/backup/cestaky2-migration` (uid 1000 = the image's `node` user). Docker works on the host (step 5 uses a throwaway `mongo:3.6` container; `docker pull mongo:3.6` beforehand). Enough disk for two copies of the dump.                                                                                                                         | Operator                |
| [ ]  | **Docker and the encrypted drive on the MicroK8s host**: `docker pull mongo:3.6` works there (step 5), and the encrypted drive is mounted there (`$DRIVE`). If it can only be mounted on another machine, replace every `cp … "$DRIVE/"` with `scp … <machine>:<drive path>/` and run each `sha256sum -c` / `diff` gate there.                                                                                                                             | Operator                |
| [ ]  | **Backups**: the old backup cron entry (if any, `sudo crontab -l`, `backup.cestaky.sh`) is commented out right after step 6 (it would fail with `mongo3-sfset` scaled to 0); the daily `deploy/backup.sh` line ([`README.md` › Backup](README.md#backup)) is added in step 14 after the first manual run.                                                                                                                                                  | Operator                |
| [ ]  | **Job image tag**: `image:` in `deploy/k8s/migrate-legacy-job.yml` (`cestovne-prikazy:2.0.0`) equals the version actually released for the cutover (and the app image); if the release is not `2.0.0`, change the tag in the manifest (PR) before the window.                                                                                                                                                                                              | User                    |
| [ ]  | **Smoke-test sign-in through the port-forward**: `http://localhost:10082` added as an authorized JavaScript origin of the Google OAuth client `<GOOGLE_CLIENT_ID>` (removed in step 14). The product owner (admin) and the user (normal user) are available in the window, with an SSH tunnel to the host (`ssh -L 10082:localhost:10082 <host>`).                                                                                                         | Operator, product owner |
| [ ]  | **Announcement ready** (step 1): text with the end time and the recipient list (all employees, the M2M consumer owner), sent when the window starts.                                                                                                                                                                                                                                                                                                       | Product owner           |

## Timing

Expected durations come from the MIG-02 rehearsal on the anonymized
production dump (`scripts/cutover-rehearsal.sh --dump …`, which prints this
table for steps 4–11); steps without a local equivalent are estimates.
The synthetic run only proves the procedure (8 users, 24 leaves).

| Step | What                                            | Synthetic rehearsal, 2026-11-12 | MIG-02 rehearsal (prod dump) | Planned (window)  | Actual |
| ---- | ----------------------------------------------- | ------------------------------- | ---------------------------- | ----------------- | ------ |
| 1    | Maintenance page + announcement                 | n/a                             | n/a                          | 5 min             |        |
| 2    | Archive `server/download`                       | n/a                             | n/a                          | 5 min             |        |
| 3    | Freeze (scale old app to 0)                     | n/a                             | n/a                          | 2 min             |        |
| 4    | Final dump + `SHA256SUMS` (+ copy to drive)     | < 0.1 s                         | `<fill>`                     | `<fill>` + copy   |        |
| 5    | Verify restore into throwaway `mongo:3.6`       | 0.5 s                           | `<fill>`                     | `<fill>`          |        |
| 6    | Stop the old database (scale to 0, kept)        | < 0.1 s                         | `<fill>`                     | 5 min             |        |
| 7    | Deploy the new stack, `/health-check` 200       | 5.2 s                           | `<fill>`                     | `<fill>` + 15 min |        |
| 8    | Restore into `cestaky_legacy` + fix script      | 0.5 s                           | `<fill>`                     | `<fill>`          |        |
| 9    | Migration Job: dry run + real run               | 0.9 s                           | `<fill>`                     | `<fill>` + 10 min |        |
| 10   | Go/no-go                                        | < 0.1 s                         | `<fill>`                     | 10 min            |        |
| 11   | Smoke test                                      | 16.4 s                          | `<fill>`                     | 30 min            |        |
| 12   | Ingress switch                                  | n/a                             | n/a                          | 5 min             |        |
| 13   | Remove maintenance page, final checks, announce | n/a                             | n/a                          | 15 min            |        |
|      | Rollback (R2–R5, old app serves the data)       | 3.8 s                           | `<fill>`                     | `<fill>`          |        |

Synthetic rehearsal: `scripts/cutover-rehearsal.sh --rollback` on a
developer machine, 2026-11-12, steps 4–11 in 23.9 s (step 11 = the API
smoke checks plus 20 TST-03 E2E tests); images already built. Production
timings are filled from the MIG-02 rehearsal; add the copy to the encrypted
drive, `kubectl` round trips and people (sign-ins, decisions) on top.

## Runbook

Each step: **who**, the commands, the check. Record each result in the
decision log. A failed check before step 6 leads to
[Abort](#abort-before-step-6); from step 6 on to
[Rollback](#rollback-after-step-6) (product owner decides).

### 1. Maintenance page and announcement (start of the window) — operator, product owner

The window starts with this step: the maintenance page goes up and the
announcement goes out at the same time, with no advance notice.

**Operator**: the snippet (prepared before the window), with the end time
filled in:

```nginx
# /etc/nginx/snippets/cestaky-maintenance.conf
# MIG-04 maintenance page for cestaky.instea.co. Included at the top of the
# server block; every request (any method, incl. the attendance API) gets 503.
default_type text/html;
add_header Retry-After 7200 always;
add_header Cache-Control "no-store" always;
return 503 '<!doctype html><html lang="en"><meta charset="utf-8"><title>Leaves: upgrade in progress</title><body style="font-family:sans-serif;max-width:40em;margin:4em auto"><h1>Leaves app is being upgraded.</h1><p>Back at <time>.</p></body></html>\n';
```

Add `include snippets/cestaky-maintenance.conf;` as the first line inside
the `server { … }` block of `cestaky.instea.co` (HTTPS server; also the
HTTP one if it proxies instead of redirecting), then:

```sh
sudo nginx -t && sudo systemctl reload nginx
curl -sI https://cestaky.instea.co/ | head -1                                   # HTTP/1.1 503 …
curl -sI https://cestaky.instea.co/ | grep -i retry-after                       # Retry-After: 7200
curl -s -o /dev/null -w '%{http_code}\n' https://cestaky.instea.co/api/attendence/2026/1   # 503
```

Set `Retry-After` (seconds) to the planned remaining downtime.

**Product owner**, as soon as the page answers `503`, to all employees and
the M2M consumer owner:

```text
Subject: Leaves app upgrade now, until about <end time>

The Leaves app (https://cestaky.instea.co) is moving to a new version now.
Until about <end time> the app and the attendance API are unavailable
(HTTP 503). Please do not enter leaves in that time. The URL, your Google
sign-in and the attendance API URL and credentials stay the same.
```

### 2. Archive the generated xlsx files — operator

```sh
OLD_POD=$(microk8s kubectl get pod -l app=cestaky -o jsonpath='{.items[0].metadata.name}')
microk8s kubectl get pod "$OLD_POD" -o jsonpath='{.status.containerStatuses[0].imageID}{"\n"}'   # running image digest → decision log
microk8s kubectl cp "$OLD_POD:/opt/app/server/download" "$CUT/download-$D"
mkdir -p "$CUT/download-$D"                     # exists even when the folder was empty
find "$CUT/download-$D" -type f | wc -l         # file count → decision log
tar czf "$CUT/cestaky-download-$D.tar.gz" -C "$CUT" "download-$D"
```

Only files generated since the last pod restart exist (the folder is not on
a volume).

### 3. Freeze — operator

```sh
microk8s kubectl scale deployment cestaky-deployment --replicas=0
microk8s kubectl wait --for=delete pod -l app=cestaky --timeout=120s
microk8s kubectl get pods -l app=cestaky        # No resources found
```

### 4. Final dump — operator

Document counts in the old database first (input of step 5; the 3.6 shell
has `count()`, not `countDocuments()`):

```sh
MONGO3_POD=$(microk8s kubectl get pod -l app=mongo3 -o jsonpath='{.items[0].metadata.name}')
microk8s kubectl exec "$MONGO3_POD" -- sh -c 'mongo --quiet -u "$MONGO_INITDB_ROOT_USERNAME" \
  -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin cestaky \
  --eval "print(db.users.count() + \" \" + db.leaves.count())"' | tee "$CUT/counts-old.txt"
```

Dump with the old script (MongoDB 3.6 tools inside the `mongo3` pod), from
the filled local copy of `$LEGACY/kubernetes/backup.cestaky.sh` (it runs
with `set -x` and echoes the password: do not keep the terminal log):

```sh
cd "$CUT" && <ops folder>/cestaky-cutover/backup.cestaky.local.sh
DUMP=$(ls -t /opt/instea/backup/mongo/dumps/mongo3/cestaky-*.gz | head -1)
cp "$DUMP" "$CUT/" && DUMP="$CUT/$(basename "$DUMP")" && echo "$DUMP"
gzip -t "$DUMP"
cd "$CUT" && sha256sum "$(basename "$DUMP")" "cestaky-download-$D.tar.gz" > SHA256SUMS && cat SHA256SUMS
```

Copy the dump, the download archive, `SHA256SUMS` and the counts to the
encrypted drive and verify there:

```sh
install -d -m 0700 "$DRIVE"
cp "$DUMP" "$CUT/cestaky-download-$D.tar.gz" "$CUT/SHA256SUMS" "$CUT/counts-old.txt" "$DRIVE/"
(cd "$DRIVE" && sha256sum -c SHA256SUMS)   # both: OK
```

### 5. Verify the dump restores — operator

Throwaway `mongo:3.6` on the host (data in memory, removed afterwards):

```sh
docker run -d --name cutover-verify36 --tmpfs /data/db --tmpfs /data/configdb mongo:3.6
ready=; for _ in $(seq 1 60); do
  docker exec cutover-verify36 mongo --quiet --eval 'db.adminCommand("ping").ok' >/dev/null 2>&1 && { ready=1; break; }
  sleep 1
done
[ -n "$ready" ] && echo READY || echo "cutover-verify36 not ready after 60 s: see 'docker logs cutover-verify36'" >&2
docker exec -i cutover-verify36 mongorestore --gzip --archive < "$DUMP"
docker exec cutover-verify36 mongo --quiet cestaky \
  --eval 'print(db.users.count() + " " + db.leaves.count())' | tee "$CUT/counts-restored.txt"
diff "$CUT/counts-old.txt" "$CUT/counts-restored.txt" && echo "COUNTS MATCH"
cp "$CUT/counts-restored.txt" "$DRIVE/"
docker rm -f cutover-verify36
```

Not `READY`, a restore error or a mismatch → **[Abort](#abort-before-step-6)**.

### 6. Stop the old database (kept) — operator

Nothing old is deleted: the old app is already at 0 replicas (step 3), the
old database is scaled to 0 here, and every old object stays (see
[Keeping the old database](#keeping-the-old-database)). Ingress
`cestaky-ingress` is replaced in step 12.

Export the live objects first (they hold the real env values, the old
database password and the HMAC key `server-private-key`; needed for a
Rollback if the objects are lost later), then copy them to the encrypted
drive (their only long-term place; the host copy goes in step 14):

```sh
install -d -m 0700 "$CUT/old-objects" "$DRIVE/old-objects"
for o in deployment/cestaky-deployment service/cestaky-service statefulset/mongo3-sfset \
         service/mongo3-service secret/cestaky-secrets ingress/cestaky-ingress pvc/mongo3-pvc; do
  microk8s kubectl get "$o" -o yaml > "$CUT/old-objects/${o/\//-}.yml"
done
cp "$CUT"/old-objects/*.yml "$DRIVE/old-objects/"
```

**Gate before continuing**: the drive copy of the dump verifies, the
restored counts equal the old ones, and the drive holds the counts and the
exported objects:

```sh
(cd "$DRIVE" && sha256sum -c SHA256SUMS) \
  && diff "$CUT/counts-old.txt" "$CUT/counts-restored.txt" \
  && diff "$CUT/counts-old.txt" "$DRIVE/counts-old.txt" \
  && diff -r "$CUT/old-objects" "$DRIVE/old-objects" \
  && echo SAFE-TO-CONTINUE
```

**Do not continue unless it printed `SAFE-TO-CONTINUE`** (otherwise fix the
copy, or [Abort](#abort-before-step-6)).

Stop the old database (the PVC and all objects stay), then comment out the
old backup cron entry, if any (`sudo crontab -e`):

```sh
microk8s kubectl scale statefulset mongo3-sfset --replicas=0
microk8s kubectl wait --for=delete pod -l app=mongo3 --timeout=120s
# pin the old app to its own image: it runs :latest with Keel force, and
# :latest becomes the new app in step 14 (a Rollback would then start the
# wrong image); use cestovne-prikazy@<digest> if the pre-window check found one
microk8s kubectl annotate deployment cestaky-deployment \
  keel.sh/policy- keel.sh/match-tag- keel.sh/trigger- keel.sh/pollSchedule-
microk8s kubectl set image deployment/cestaky-deployment \
  cestaky=registry.instea.co/cestovne-prikazy:0.1.0
microk8s kubectl get deployment cestaky-deployment \
  -o jsonpath='{.spec.template.spec.containers[0].image}{"\n"}'   # …:0.1.0
microk8s kubectl get statefulset mongo3-sfset deployment cestaky-deployment   # both 0/0
microk8s kubectl get pvc mongo3-pvc && microk8s kubectl get ingress cestaky-ingress   # both still exist
```

From here on, a failure leads to **[Rollback](#rollback-after-step-6)**.

### 7. Deploy the new stack — operator

Follow [`README.md` › First-time setup](README.md#first-time-setup) steps 2–4:
create Secrets `mongo8-secrets` and `cestaky2-secrets` (M2M values
unchanged), apply `mongo8.yml`, run Job `mongo8-rs-init`, apply
`config.yml` and `app.yml`. **Do not apply `ingress.yml` yet.** Then:

```sh
microk8s kubectl rollout status deployment cestaky2-deployment --timeout=180s
microk8s kubectl logs deploy/cestaky2-deployment | grep -m1 'Leaves API'   # Leaves API 2.0.0 started (production) …
microk8s kubectl port-forward service/cestaky2-service 10082:80 &   # keep it for step 11
curl -i http://localhost:10082/health-check     # 200 {"checkMongo":"ok"}
```

### 8. Restore the legacy data into MongoDB 8 — operator

The MIG-01 restore command (users and leaves only, into `cestaky_legacy`).
The dump is streamed through `kubectl exec -i` (`--archive` without a
value reads stdin), not copied: the pod's `/tmp` is a 64 MiB volume.

```sh
microk8s kubectl exec -i mongo8-sfset-0 -c mongo8 -- sh -c 'mongorestore \
  -u "$MONGO_INITDB_ROOT_USERNAME" -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin \
  --nsInclude "cestaky.users" --nsInclude "cestaky.leaves" --nsFrom "cestaky.*" --nsTo "cestaky_legacy.*" \
  --noIndexRestore --gzip --archive' < "$DUMP"
microk8s kubectl exec mongo8-sfset-0 -c mongo8 -- sh -c 'mongosh --quiet \
  -u "$MONGO_INITDB_ROOT_USERNAME" -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin \
  cestaky_legacy --eval "print(db.users.countDocuments() + \" \" + db.leaves.countDocuments())"'   # = counts-old.txt
```

**Fix script slot**: the reviewed `mongosh` script for the findings decided
as `fix-in-source-before-cutover` in MIG-02 (skip when there are none). It
changes only `cestaky_legacy`, never the old database or the dump:

```sh
microk8s kubectl cp <ops folder>/cestaky-cutover/fix-cestaky-legacy.js mongo8-sfset-0:/tmp/fix.js -c mongo8
microk8s kubectl exec mongo8-sfset-0 -c mongo8 -- sh -c 'mongosh --quiet \
  -u "$MONGO_INITDB_ROOT_USERNAME" -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin \
  cestaky_legacy /tmp/fix.js; rc=$?; rm -f /tmp/fix.js; exit $rc'
```

Note the source PENDING count for step 11 (missing `state` migrates as
`PENDING`):

```sh
microk8s kubectl exec mongo8-sfset-0 -c mongo8 -- sh -c 'mongosh --quiet \
  -u "$MONGO_INITDB_ROOT_USERNAME" -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin \
  cestaky_legacy --eval "print(db.leaves.countDocuments({ \$or: [{ state: \"PENDING\" }, { state: null }] }))"'
```

### 9. Migrate (k8s Job with the new image) — operator

Job [`k8s/migrate-legacy-job.yml`](k8s/migrate-legacy-job.yml) runs
`node dist/migration/migrate-legacy.js` of `cestovne-prikazy:2.0.0` with
`MONGO_URL` from `cestaky2-secrets` and `LEGACY_MONGO_URL` from a
temporary Secret (same app user, database `cestaky_legacy`). It writes
`report.json`, `report.md` and `decisions.csv` to
`/opt/instea/backup/cestaky2-migration/<UTC time>-<mode>/` on the host and
prints `report.md` and the exit code to its log.

The password goes through an env file written by the shell builtin
`printf` (mode 600, deleted right away), so it is neither in a process's
arguments nor printed:

```sh
APP_USER=$(microk8s kubectl get secret mongo8-secrets -o jsonpath='{.data.MONGO_APP_USERNAME}' | base64 -d)
APP_PW=$(microk8s kubectl get secret mongo8-secrets -o jsonpath='{.data.MONGO_APP_PASSWORD}' | base64 -d)
(umask 077 && printf 'LEGACY_MONGO_URL=mongodb://%s@mongo8-service:27017/cestaky_legacy?authSource=cestaky&replicaSet=rs0\n' \
  "$APP_USER:$APP_PW" > "$CUT/migration.env")
microk8s kubectl create secret generic cestaky2-migration-secrets --from-env-file="$CUT/migration.env"
rm -f "$CUT/migration.env"; unset APP_PW

# wait_job: until the Job succeeded or failed, then its log. Gives up after
# 2000 s (the Job's activeDeadlineSeconds is 1800).
wait_job() {
  local i
  for i in $(seq 1 1000); do
    if microk8s kubectl get job migrate-legacy -o jsonpath='{.status.succeeded}{.status.failed}' | grep -q 1; then
      microk8s kubectl logs job/migrate-legacy
      return 0
    fi
    sleep 2
  done
  echo "TIMEOUT: Job migrate-legacy not finished after 2000 s; see 'microk8s kubectl describe job migrate-legacy'" >&2
  return 1
}
```

Dry run (the default mode of the manifest):

```sh
cd "$REPO/deploy/k8s"
microk8s kubectl apply -f migrate-legacy-job.yml
wait_job | tee "$CUT/migrate-dry-run.log"        # last line: migrate-legacy exit code: 0
```

Compare with the `report.json` of the last MIG-02 rehearsal (copied to the
ops folder as `rehearsal-report.json`): the same finding codes; counts
differ only by records created since the rehearsal dump.

```sh
sudo python3 - "$(sudo sh -c 'ls -d /opt/instea/backup/cestaky2-migration/*-dry-run | tail -1')/report.json" \
  "<ops folder>/cestaky-cutover/rehearsal-report.json" <<'EOF'
import json, sys
now, reh = (json.load(open(p)) for p in sys.argv[1:3])
for k in ("source", "migrated", "skipped"):
    print(k, "window", now[k], "rehearsal", reh[k])
codes = sorted(set(now["findingsByCode"]) | set(reh["findingsByCode"]))
for c in codes:
    print(f'{c:34} window {now["findingsByCode"].get(c, 0):5}  rehearsal {reh["findingsByCode"].get(c, 0):5}')
print("SAME CODES" if set(now["findingsByCode"]) == set(reh["findingsByCode"]) else "CODES DIFFER")
EOF
```

A new code, or an exit code other than `0` → stop and decide (step 10).
Real run:

```sh
microk8s kubectl delete job migrate-legacy
microk8s kubectl set env --local -o yaml -f migrate-legacy-job.yml MIGRATE_MODE=migrate \
  | microk8s kubectl apply -f -
wait_job | tee "$CUT/migrate-run.log"             # last line: migrate-legacy exit code: 0
sudo tar czf "$CUT/migration-reports-$D.tar.gz" -C /opt/instea/backup/cestaky2-migration .
cp "$CUT/migration-reports-$D.tar.gz" "$CUT"/migrate-*.log "$DRIVE/"
```

Exit `2` (target not empty: for example a second real run) is refused
without writing. Re-running after a fix is `MIGRATE_MODE=replace` (empties
the target `users`, `leaves`, `refreshtokens`, `auditlogs` first), only on
the product owner's decision.

### 10. Go/no-go — operator checks, product owner decides

All must hold, else **[Rollback](#rollback-after-step-6)** (or, on the
product owner's decision and within the window, run only the fix script of
step 8 again (do not re-run the restore: without `--drop` it fails on
duplicate keys) and re-run step 9 with `MIGRATE_MODE=replace`):

- the real run's exit code is `0`;
- 0 findings with severity `error`;
- `migrated + skipped = source` for users and for leaves;
- every warning code was already decided in MIG-02 (`decisions.csv`).

```sh
sudo python3 - "$(sudo sh -c 'ls -d /opt/instea/backup/cestaky2-migration/*-migrate | tail -1')/report.json" <<'EOF'
import json, sys
r = json.load(open(sys.argv[1]))
errors = [f for f in r["findings"] if f["severity"] == "error"]
print("dryRun", r["dryRun"], "| errors", len(errors))
for c in ("users", "leaves"):
    ok = r["migrated"][c] + r["skipped"][c] == r["source"][c]
    print(c, r["migrated"][c], "+", r["skipped"][c], "=", r["source"][c], "OK" if ok else "MISMATCH")
print("warning codes:", sorted({f["code"] for f in r["findings"] if f["severity"] == "warning"}))
EOF
```

Record GO / NO-GO, time and the product owner's name in the decision log.

### 11. Smoke test (port-forward, real data) — product owner, user, operator

Through the SSH tunnel, browser at `http://localhost:10082` (Chrome or
Firefox; `localhost` counts as a secure origin):

| Check                                                                                                                                                                                  | Who                 |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| Google sign-in as an admin works; the admin menu (Users, Audit) is shown.                                                                                                              | Product owner       |
| Google sign-in as a normal user works.                                                                                                                                                 | User                |
| `/leaves` shows the migrated leaves: `migrated.leaves` of the report (spot-check three known leaves, incl. the oldest); `db.leaves.countDocuments()` in `cestaky` equals it.           | Product owner       |
| The calendar renders the current month with approved and pending leaves.                                                                                                               | User                |
| The user creates a leave in a future month and deletes it; the admin sees both entries for it in `/audit` (they stay). Tell `APPROVAL_MAIL_RECEIVER` that a test notification arrives. | User, product owner |
| `/approval` lists as many PENDING leaves as the source count of step 8.                                                                                                                | Product owner       |
| Attendance: `200` for the previous and the current month with the M2M credentials (commands below); spot-check one person's hours.                                                     | Operator            |

```sh
for ym in <YYYY>/<previous month> <YYYY>/<current month>; do
  curl -sS -u '<M2M user>' -o /dev/null -w "$ym: %{http_code}\n" \
    "http://localhost:10082/api/attendence/$ym"
done
```

Every failed check is a no-go, or explained in the decision log.

### 12. Route traffic to the new app — operator

```sh
microk8s kubectl apply -f "$REPO/deploy/k8s/ingress.yml"
microk8s kubectl get ingress cestaky-ingress \
  -o jsonpath='{.spec.rules[0].http.paths[0].backend.service.name}{"\n"}'   # cestaky2-service
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:<ingress port>/cestaky/health-check     # 200 (the port host nginx proxies to)
kill %1 2>/dev/null   # the port-forward of step 7
```

### 13. Remove the maintenance page — operator, product owner

Remove the `include snippets/cestaky-maintenance.conf;` line from
`<nginx site file>`, then:

```sh
sudo nginx -t && sudo systemctl reload nginx
curl -s -o /dev/null -w '%{http_code}\n' https://cestaky.instea.co/health-check   # 200
curl -s -o /dev/null -w '%{http_code}\n' -u '<M2M user>' \
  "https://cestaky.instea.co/api/attendence/<YYYY>/<current month>"            # 200
```

Sign in at `https://cestaky.instea.co` (product owner). The M2M consumer
owner confirms the consumer's next call returned `200`. The product owner
announces completion (and that leaves entered after the freeze time must be
entered again only if a Rollback happens later).

### 14. The day after — operator

After a successful smoke test and one working day of normal use, in a
shell with the variable block of [Conventions](#conventions). First the
gate: the drive holds everything a later Rollback needs (dump, download
archive, counts, exported objects, migration reports):

```sh
(cd "$DRIVE" && sha256sum -c SHA256SUMS) \
  && diff "$CUT/counts-old.txt" "$DRIVE/counts-old.txt" \
  && diff "$CUT/counts-restored.txt" "$DRIVE/counts-restored.txt" \
  && diff -r "$CUT/old-objects" "$DRIVE/old-objects" \
  && cmp "$CUT/migration-reports-$D.tar.gz" "$DRIVE/migration-reports-$D.tar.gz" \
  && echo SAFE-TO-DELETE
```

**Do not continue unless it printed `SAFE-TO-DELETE`.** Then:

```sh
"$REPO/deploy/backup.sh"                                   # first new backup (OPS-02), same day as the clean-up
microk8s kubectl exec mongo8-sfset-0 -c mongo8 -- sh -c 'mongosh --quiet \
  -u "$MONGO_INITDB_ROOT_USERNAME" -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin \
  --eval "db.getSiblingDB(\"cestaky_legacy\").dropDatabase()"'
microk8s kubectl delete job migrate-legacy
microk8s kubectl delete secret cestaky2-migration-secrets
```

The old stack (`mongo3-sfset`, `mongo3-pvc`, `cestaky-deployment`, …)
stays, scaled to 0: see [Keeping the old database](#keeping-the-old-database).

Also:

- add the daily `deploy/backup.sh` cron line
  ([`README.md` › Backup](README.md#backup));
- delete the copies from the host (all are on the drive, checked by the
  gate above): `$CUT` (including `old-objects/` with the old passwords and
  the HMAC key, and the counts), the final dump in
  `/opt/instea/backup/mongo/dumps/mongo3/`, and
  `/opt/instea/backup/cestaky2-migration/*` (reports contain emails);
- remove `http://localhost:10082` from the Google OAuth client's origins;
- remove `release-as: 2.0.0` from `release-please-config.json`
  ([`README.md` › First release](README.md#first-release-and-repository-settings));
- move auto-deploy to `latest`
  ([`README.md` › At the cutover](README.md#at-the-cutover)): set the
  repository variable `PUSH_LATEST=true`, merge a PR that changes the image
  of `deploy/k8s/app.yml` to `registry.instea.co/cestovne-prikazy:latest`,
  wait for its release run, then `microk8s kubectl apply -f
"$REPO/deploy/k8s/app.yml"`;
- `git -C "$REPO" worktree remove "$LEGACY"`;
- close the decision log with the actual timings.

## Abort (before step 6)

No data has changed; the old database still runs. Product owner decides;
operator runs:

```sh
microk8s kubectl scale deployment cestaky-deployment --replicas=1
microk8s kubectl rollout status deployment cestaky-deployment --timeout=180s
```

Remove the maintenance page (step 13 commands), check
`https://cestaky.instea.co/health-check` → `200`, and tell everyone the app
is back and the upgrade is postponed. Record the reason in the decision log.

## Rollback (after step 6)

Decided by the product owner. Restores the old app with the data as of the
freeze; everything written in the new app after the cutover is lost.
Normally the old objects are still there ([Keeping the old database](#keeping-the-old-database)),
so the Rollback only scales them up and restores the old Ingress; the
fallbacks in R3–R5 apply only if they were deleted since.

**After step 14** the host copies are gone: run the variable block of
[Conventions](#conventions), then restore the files from the drive and
re-create the `legacy-final` worktree before R3:

```sh
install -d -m 0700 "$CUT/old-objects"
cp "$DRIVE"/counts-*.txt "$CUT/" && cp "$DRIVE"/old-objects/*.yml "$CUT/old-objects/"
git -C "$REPO" fetch --tags && git -C "$REPO" worktree add "$LEGACY" legacy-final
```

1. **Maintenance page**: the operator part of step 1.
2. **Stop the new app**:

   ```sh
   microk8s kubectl scale deployment cestaky2-deployment --replicas=0
   ```

3. **Start the old database** (normal case, `mongo3-sfset` exists):

   ```sh
   microk8s kubectl scale statefulset mongo3-sfset --replicas=1
   microk8s kubectl rollout status statefulset mongo3-sfset --timeout=180s
   ```

   Then compare `db.users.count()` / `db.leaves.count()` (step 4 command)
   with `counts-old.txt`.

   **Fallback, `mongo3-sfset` was deleted**: redeploy the old stack from
   `legacy-final` with the old image pinned.
   The manifests in git hold `<username>` / `<password>` placeholders: make
   filled copies outside the repository from the objects exported in step 6
   (`old-objects/`, also on the drive). Fill only `<username>` /
   `<password>`. Never apply a `kind: Secret` document from git
   (`kubernetes/cestaky-secrets.yml` is a template with
   `<generated-private-key>`): the command below drops any Secret document
   from the copies, and Secret `cestaky-secrets` is re-created from the
   exported HMAC key instead (a new key would sign out every user).

   ```sh
   install -d -m 0700 "$CUT/rollback" && cd "$CUT/rollback"
   cp "$LEGACY/kubernetes/mongo3.yml" "$LEGACY/kubernetes/cestaky.yml" .
   for f in mongo3.yml cestaky.yml; do python3 - "$f" <<'EOF'
   import re, sys
   path = sys.argv[1]
   docs = re.split(r"(?m)^---[ \t]*\n", open(path).read())
   keep = [d for d in docs if not re.search(r"(?m)^kind:[ \t]*Secret[ \t]*$", d)]
   open(path, "w").write("---\n".join(keep))
   print(path, "- Secret documents dropped:", len(docs) - len(keep))
   EOF
   done
   # fill the placeholders from old-objects/statefulset-mongo3-sfset.yml and
   # old-objects/deployment-cestaky-deployment.yml, then pin the image:
   sed -i 's#registry.instea.co/cestovne-prikazy:latest#registry.instea.co/cestovne-prikazy:0.1.0#' cestaky.yml
   ! grep -n '<username>\|<password>\|<generated-private-key>\|:latest\|^kind: *Secret' mongo3.yml cestaky.yml \
     && echo NO-PLACEHOLDERS                     # anything printed above: fix it, do not apply

   sed -n 's/^  server-private-key: //p' "$CUT/old-objects/secret-cestaky-secrets.yml" | base64 -d > key.pem
   microk8s kubectl create secret generic cestaky-secrets --from-file=server-private-key=key.pem
   rm key.pem
   ```

   PVC size: if `mongo3-pvc` was resized since `legacy-final`, applying the
   manifest's smaller request fails (and a fresh PVC would be too small).
   Compare and set the manifest's `storage:` to the exported value:

   ```sh
   sed -n '/^spec:/,/^status:/s/^ *storage: //p' "$CUT/old-objects/pvc-mongo3-pvc.yml"   # live request
   grep -n 'storage:' mongo3.yml                                                         # 2Gi in legacy-final
   ```

   Then:

   ```sh
   microk8s kubectl apply -f mongo3.yml       # reuses PVC mongo3-pvc while it exists, else a fresh one
   microk8s kubectl rollout status statefulset mongo3-sfset --timeout=180s
   ```

   Use `cestovne-prikazy@<digest>` instead of `:0.1.0` if the pre-window
   check found a different digest.

4. **Restore the data** only if a fresh PVC was created (`mongo3-pvc` was
   deleted): copy the final dump from the drive, verify `sha256sum -c`, and
   run the filled copy of `$LEGACY/kubernetes/restore.sh` with
   `RESTORE_DB=cestaky` (it reads `dump.gz` from the current directory):

   ```sh
   cd "$CUT/rollback" && cp "$DRIVE/cestaky-<timestamp>.gz" dump.gz
   <ops folder>/cestaky-cutover/restore.local.sh       # RESTORE_DB=cestaky
   ```

   Then compare `db.users.count()` / `db.leaves.count()` (step 4 command)
   with `counts-old.txt`.

5. **Old app and ingress**. Normal case (`cestaky-deployment` exists):
   scale it up, and replace the new Ingress `cestaky-ingress` (step 12) by
   the old one, the `kind: Ingress` document of `legacy-final`'s
   `kubernetes/cestaky.yml` (no placeholders in it). The maintenance page is
   still up, so the short gap between delete and apply is not visible:

   ```sh
   microk8s kubectl scale deployment cestaky-deployment --replicas=1
   microk8s kubectl rollout status deployment cestaky-deployment --timeout=180s
   install -d -m 0700 "$CUT/rollback" && cd "$CUT/rollback"
   python3 - "$LEGACY/kubernetes/cestaky.yml" > ingress-old.yml <<'EOF'
   import re, sys
   docs = re.split(r"(?m)^---[ \t]*\n", open(sys.argv[1]).read())
   print("---\n".join(d for d in docs if re.search(r"(?m)^kind:[ \t]*Ingress[ \t]*$", d)), end="")
   EOF
   grep -c '^kind: Ingress' ingress-old.yml     # 1
   microk8s kubectl delete ingress cestaky-ingress
   microk8s kubectl apply -f ingress-old.yml
   ```

   Fallback (the old app was redeployed in R3): `cestaky.yml` also contains
   the old Ingress, so applying it starts the app and routes traffic back:

   ```sh
   microk8s kubectl delete ingress cestaky-ingress
   microk8s kubectl apply -f cestaky.yml
   microk8s kubectl rollout status deployment cestaky-deployment --timeout=180s
   ```

   Either way:

   ```sh
   microk8s kubectl get ingress cestaky-ingress \
     -o jsonpath='{.spec.rules[0].http.paths[0].backend.service.name}{"\n"}'   # cestaky-service
   ```

   Check the old app while the maintenance page is still up, through a
   port-forward (from a workstation: `ssh -L 10081:localhost:10081 <host>`):

   ```sh
   microk8s kubectl port-forward service/cestaky-service 10081:80 & PF=$!
   curl -s -o /dev/null -w '%{http_code}\n' http://localhost:10081/health-check   # 200
   ```

   Open `http://localhost:10081` in the browser for the leave list (Google
   sign-in there works only if `http://localhost:10081` is an authorized
   origin of the old OAuth client; otherwise check sign-in at the public URL
   right after removing the maintenance page). Then `kill "$PF"`, remove the
   maintenance page (step 13), re-enable the old backup cron entry, and
   announce. Keep the new stack scaled to 0 (and `mongo8-pvc`) for the
   analysis; record everything in the decision log.

## Keeping the old database

After the cutover the old stack stays in the cluster, scaled to 0, with the
data as of the freeze (step 3):

| Object                                                     | State after the cutover                                                          |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------- |
| StatefulSet `mongo3-sfset`, Service `mongo3-service`       | 0 replicas                                                                       |
| PVC `mongo3-pvc`                                           | kept: the old database files                                                     |
| Deployment `cestaky-deployment`, Service `cestaky-service` | 0 replicas                                                                       |
| Secret `cestaky-secrets`                                   | kept (HMAC key of the old app)                                                   |
| Ingress `cestaky-ingress`                                  | now the new app's (step 12); the old one is in `legacy-final` and `old-objects/` |

- **Read the old data**: scale the database up, query it with the 3.6
  shell (as in step 4), scale it down again. Do not write to it: it is the
  frozen copy, and nothing written there reaches the new app.

  ```sh
  microk8s kubectl scale statefulset mongo3-sfset --replicas=1
  microk8s kubectl rollout status statefulset mongo3-sfset --timeout=180s
  # … mongo shell in the pod, as in step 4 …
  microk8s kubectl scale statefulset mongo3-sfset --replicas=0
  ```

- **Keep `cestaky-deployment` at 0** except in a Rollback; it has no
  Ingress any more. It is pinned to `cestovne-prikazy:0.1.0` without Keel
  annotations (step 6), so moving `:latest` to the new app does not touch
  it; never point it at `:latest` again.
- **Backups**: the old data no longer changes; the final dump on the
  encrypted drive (step 4) is its backup. The old backup cron entry stays
  commented out.
- **Removing it later** is a separate decision of the product owner. Then
  `microk8s kubectl delete deployment cestaky-deployment service/cestaky-service
statefulset/mongo3-sfset service/mongo3-service secret/cestaky-secrets
pvc/mongo3-pvc`; from then on a Rollback takes the fallbacks of R3–R5
  (fresh PVC and restore of the final dump).

## Local rehearsal

[`scripts/cutover-rehearsal.sh`](../scripts/cutover-rehearsal.sh) runs
steps 4–11 with docker on a developer machine (MIG-04 acceptance: "the
final MIG-02 rehearsal executes the dump-to-smoke-test steps with local
equivalents") and
prints the timing table. It uses the same pieces as production: the
`mongo:8.0` image and the replica-set init script of
[`k8s/mongo8-rs-init.yml`](k8s/mongo8-rs-init.yml), the MIG-01 restore
command, the migration command of
[`k8s/migrate-legacy-job.yml`](k8s/migrate-legacy-job.yml) in the new
image, and the step-10 criteria.

```sh
pnpm install
# synthetic data (MIG-03 dataset), with the Rollback rehearsal:
scripts/cutover-rehearsal.sh --rollback
# MIG-02: anonymized production dump, decided fixes and decisions:
scripts/cutover-rehearsal.sh --dump cestaky-anon-<date>.gz \
  --fix-script <ops folder>/cestaky-cutover/fix-cestaky-legacy.js \
  --decisions <ops folder>/cestaky-cutover/decisions.csv --rollback
```

| Runbook step | Local equivalent                                                                                                                                                                                                                                                                                                                                                                |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| (setup)      | `mongo:3.6` with a root user, seeded with the synthetic data or `--dump`; source counts taken.                                                                                                                                                                                                                                                                                  |
| 4            | `mongodump --gzip --archive` with the 3.6 tools (as `backup.cestaky.sh`), `SHA256SUMS` + `sha256sum -c` (a stand-in download archive).                                                                                                                                                                                                                                          |
| 5            | Restore into a throwaway `mongo:3.6`, compare users / leaves counts.                                                                                                                                                                                                                                                                                                            |
| 6            | The "production" 3.6 container is removed (production only scales it to 0; locally the R2–R4 rehearsal then covers the fallback with a fresh volume).                                                                                                                                                                                                                           |
| 7            | `mongo:8.0` with `--replSet rs0 --keyFile`, root user; the committed `init.js` creates the app user; the new app starts with that user, `/health-check` 200.                                                                                                                                                                                                                    |
| 8            | MIG-01 `mongorestore` into `cestaky_legacy`; fix script (`--fix-script`, or for the synthetic data a built-in fix of its one invalid leave).                                                                                                                                                                                                                                    |
| 9            | The Job's shell command in the new image (`--read-only`, uid 1000), `MIGRATE_MODE=dry-run`, then `migrate`; reports under `--out`.                                                                                                                                                                                                                                              |
| 10           | Exit 0, 0 errors, `migrated + skipped = source`, same codes as the dry run, every warning code decided (with `--decisions`).                                                                                                                                                                                                                                                    |
| 11           | API smoke on the migrated data (app in `NODE_ENV=test` with the fake Google verifier): health, sign-in as a migrated admin and user, leave count, PENDING count, create + delete + audit entries, attendance M2M auth; then the TST-03 E2E subset (`leave-list`, `leave-create`, `leave-delete`, `approval`) against a second app instance on `cestaky-e2e` via `E2E_BASE_URL`. |
| R2–R5        | `--rollback` (the fallbacks of R3–R5): new app stopped, fresh `mongo:3.6`, restore of the final dump as `restore.sh` does, the old app (built from git `193b89f` like the parity harness) serves every restored user and leave.                                                                                                                                                 |

Not covered locally: the maintenance page, `kubectl cp` from the old pod,
Secrets and `kubectl` itself, the real Google sign-in, the ingress switch,
and the attendance comparison (run `pnpm parity --dump <dump>` of MIG-03 on
the same dump for that). The old app image built from git has no web
bundles; production Rollback uses the real `cestovne-prikazy:0.1.0`.
