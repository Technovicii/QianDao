# QianDao

QianDao is a standalone study attendance module for controlled demonstrations,
with dynamic QR check-in, leave approval, makeup photo evidence, administrator
attendance corrections, user promotion and XLSX reports.

## Project status

Implementation candidate for [Issue #1](https://github.com/Technovicii/QianDao/issues/1).
It has been installed, formatted, linted, type-checked, built and exercised by the
committed unit, integration and browser suites for this revision; the executed
evidence is in the [implementation checkpoint](docs/implementation-checkpoint.md).
It is not accepted for production and real-phone camera behaviour is still
unverified; see [known limitations](docs/known-limitations.md).

## Local development

Use Node.js 24 LTS and npm. From the repository root:

```sh
npm ci
QIANDAO_DEMO=1 npm run dev
```

On PowerShell, set `$env:QIANDAO_DEMO = '1'` before running `npm run dev`.
Open `http://127.0.0.1:5173`. Select the fictional demonstration administrator
or any of the five fictional students. Separate browser profiles or private
windows allow simultaneous independent sessions.

The server defaults to loopback and demo authentication is disabled unless
explicitly enabled. Do not enable demo login on a public deployment.
The example environment file documents variables; set them in the shell
(the application does not automatically load the example file). Raise
`QIANDAO_RATE_LIMIT` when many devices share one address, such as a classroom
NAT.

## Built application

```sh
npm run build
QIANDAO_DEMO=1 npm run start
```

Open `http://127.0.0.1:3000`. The server serves the built Vue application from a
single origin. For trusted-network testing, set an explicit host, public browser
origin and HTTPS reverse proxy as appropriate. Native and browser QR scanning
require the same configured origin. Browser cameras require HTTPS or a supported
localhost secure context.

All business data and photo evidence are held in memory and disappear on restart.
Rotating QR codes do not prevent real-time sharing or proxy attendance.

## Engineering

- [Repository instructions](AGENTS.md)
- [Contribution guide](CONTRIBUTING.md)
- [Architecture](docs/architecture.md)
- [Business rules](docs/business-rules.md)
- [API conventions](docs/api.md)
- [Integration guide](docs/integration-guide.md)
- [Build and verification](docs/development/build-and-test.md)
- [Known limitations](docs/known-limitations.md)
- [Implementation checkpoint](docs/implementation-checkpoint.md)
- [中文使用与演进指南 (Chinese usage and evolution guide)](docs/usage-guide.zh-CN.md)

## License

[MIT](LICENSE).
