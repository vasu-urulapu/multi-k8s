# multi-k8s

A small app for learning Kubernetes, and for testing tools against something real. You enter a number, and it works out that Fibonacci value.

```
browser ──HTTPS──► ingress ─┬─ /     ► client (React, nginx)
                            └─ /api  ► server (Express) ─┬─► Postgres: every number entered
                                                         └─► Redis ◄─► worker: calculates the value
```

## Run it on your computer
Needs Docker, [kind](https://kind.sigs.k8s.io) and kubectl. It uses its own cluster, so your other clusters aren't touched.

```bash
scripts/local.sh up                 # build and start, then open https://localhost:8443
scripts/local.sh test               # check the running app
scripts/local.sh kubectl get pods   # any kubectl command, on this cluster only
scripts/local.sh down               # delete the cluster and its data
```

Your browser will warn about the certificate, because the script makes its own.

## Tests
```bash
for app in client server worker; do (cd $app && npm ci && npm test); done
```

## Run it on another cluster
1. Build the three images, push them to your registry, and change the `image:` lines in `k8s/`.
2. Create two secrets: `pgpassword` (key `PGPASSWORD`) and `ingress-tls` (a TLS certificate).
3. Set `ingressClassName` in `k8s/ingress-service.yaml` to your ingress controller.
4. Run `kubectl apply -f k8s/`.

## For testing other tools
| What | Use it for |
|---|---|
| `scan-fixtures/crypto/` | Security scanners: weak and modern encryption, added on purpose |
| `scan-fixtures/clean/` | False alarms: look-alikes that should not be reported |
| `scan-fixtures/expected.json` | What a scanner should find, by file and line |
| `node scripts/make-logs.mjs` | Log tools: the same 10,000 lines each time, with known counts and fake secrets |

The app uses nothing in `scan-fixtures/`. The weak code there must not be copied.
