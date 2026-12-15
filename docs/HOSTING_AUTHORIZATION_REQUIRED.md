# Hosting and authorization gates

The existing GitHub Pages deployment uses the verified GitHub account. The four dynamic projects still need their specified release gates, production configuration, safe demo data and a public smoke test. A provider sign-in becomes relevant once a specific application meets these requirements and a free account is confirmed to prevent additional charges. Treat bundled storage, external-service requests and trial expirations as separate cost checks.

Legacy data and rights gates are handled in the private portfolio audit. Preserve the verified status of existing public sites during future release attempts.

## OpsLedger

The verified local revision uses loopback for PostgreSQL and its cooperating receiver. A hosted candidate needs the maintained frontend, API, worker, receiver and durable PostgreSQL in an isolated synthetic environment. Approval needs to cover the zero-cost configuration for the full runtime. Record the tested revision, exact HTTPS URL and the results of the hosted approval, retry, audit and tenant-isolation journeys in the release receipt. The registry lists the public source while the supervisor reviews hosting and the hosted evidence. [OpsLedger verification and receipt requirements](DEPLOYMENT_STATUS.md#opsledger-local-demo-verification)
