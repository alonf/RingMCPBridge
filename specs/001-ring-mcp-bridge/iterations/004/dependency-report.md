# Dependency Report: Iteration 004

**Schema**: v1
**Reviewed**: 2026-12-18
**Baseline Ref**: 77cf043430f17fac8583cd66f00683b0767cd8da

At the 16 December checkpoint the scaffold flagged a mismatch between task and file counts. Git confirms 181 changed files from `77cf043` to `ec2555e`. Ten of 13 tasks are complete. Files include implementation, tests and governance records. Task associations derived from broad file globs are indicative only.

## Dependency Delta

| Ecosystem | Package | Prior Version | New Version | Change Type | License | Owning Task |
| --------- | ------- | ------------- | ----------- | ----------- | ------- | ----------- |
| npm | ring-client-api | 14.3.0 | 15.0.0 | upgraded | MIT | RW |
| npm | tedious | 20.3.8 | 20.6.0 | transitive SQL driver update | MIT | RV |
| npm | vite | 8.3.5 | 8.3.7 | development tooling patch | MIT | RV |

## New-to-Project

No direct package was added. The Vite update refreshed Rolldown bindings and optional WebAssembly dependencies.

## Vulnerability Scan

- status: scanned
- tool: npm
- version: 11.9.0
- exit_code: 0
- high_critical_findings: 0

On 18 December the production lockfile audit reproduced the high severity
[SQL driver advisory](https://github.com/advisories/GHSA-2mw9-3rwf-qwcg).
The installed mssql 12.7.13 accepts tedious 20.x. Updating the lockfile selected
20.6.0 and removed the previous driver's unused dependency on @js-joda/core.
The full audit separately identified a critical [development server advisory](https://github.com/advisories/GHSA-p4f5-76q4-ffq7).
The development pin moved to Vite 8.3.7. No exception or forced upgrade was used.

| Check on the updated lockfile | Exit | Result |
| --- | --- | --- |
| `npm audit --package-lock-only --omit=dev --json` | 0 | Zero reported production vulnerabilities |
| `npm audit --package-lock-only --json` | 1 | 15 moderate findings, zero high and zero critical |
| `npm ci --ignore-scripts --no-audit --no-fund` | 0 | Fresh install in an isolated directory with both workspace manifests |
| `npm run typecheck` | 0 | Project TypeScript check |

All nodes named by the 15 remaining findings have the dev flag in the lockfile.
The full audit remains nonzero. Advisory results are a point-in-time observation.

## Historical audit on 16 December

- status: scanned
- tool: npm
- version: 11.9.0
- exit_code: 1
- high_critical_findings: 1

```text
{
  "auditReportVersion": 2,
  "vulnerabilities": {
    "@eslint/config-array": {
      "name": "@eslint/config-array",
      "severity": "moderate",
      "isDirect": false,
      "via": [
        "minimatch"
      ],
      "effects": [],
      "range": "0.23.0 - 0.23.5",
      "nodes": [
        "node_modules/@eslint/config-array"
      ],
      "fixAvailable": true
    },
    "@stryker-mutator/core": {
      "name": "@stryker-mutator/core",
      "severity": "moderate",
      "isDirect": true,
      "via": [
        "minimatch"
      ],
      "effects": [
        "@stryker-mutator/vitest-runner"
      ],
      "range": ">=6.4.2",
      "nodes": [
        "node_modules/@stryker-mutator/core"
      ],
      "fixAvailable": false
    },
    "@stryker-mutator/vitest-runner": {
      "name": "@stryker-mutator/vitest-runner",
      "severity": "moderate",
      "isDirect": true,
      "via": [
        "@stryker-mutator/core"
      ],
      "effects": [],
      "range": "*",
      "nodes": [
        "node_modules/@stryker-mutator/vitest-runner"
      ],
      "fixAvailable": false
    },
    "@typescript-eslint/eslint-plugin": {
      "name": "@typescript-eslint/eslint-plugin",
      "severity": "moderate",
      "isDirect": false,
      "via": [
        "@typescript-eslint/type-utils",
        "@typescript-eslint/utils"
      ],
      "effects": [],
      "range": "6.16.0 - 8.72.2",
      "nodes": [
        "node_modules/@typescript-eslint/eslint-plugin"
      ],
      "fixAvailable": true
    },
    "@typescript-eslint/parser": {
      "name": "@typescript-eslint/parser",
      "severity": "moderate",
      "isDirect": false,
      "via": [
        "@typescript-eslint/typescript-estree"
      ],
      "effects": [
        "typescript-eslint"
      ],
      "range": "6.16.0 - 8.72.2",
      "nodes": [
        "node_modules/@typescript-eslint/parser"
      ],
      "fixAvailable": {
        "name": "typescript-eslint",
        "version": "8.76.0",
        "isSemVerMajor": false
      }
    },
    "@typescript-eslint/type-utils": {
      "name": "@typescript-eslint/type-utils",
      "severity": "moderate",
      "isDirect": false,
      "via": [
        "@typescript-eslint/typescript-estree",
        "@typescript-eslint/utils"
      ],
      "effects": [],
      "range": "6.16.0 - 8.72.2",
      "nodes": [
        "node_modules/@typescript-eslint/type-utils"
      ],
      "fixAvailable": true
    },
    "@typescript-eslint/typescript-estree": {
      "name": "@typescript-eslint/typescript-estree",
      "severity": "moderate",
      "isDirect": false,
      "via": [
        "minimatch"
      ],
      "effects": [
        "@typescript-eslint/parser",
        "@typescript-eslint/type-utils",
        "@typescript-eslint/utils",
        "typescript-eslint"
      ],
      "range": "6.16.0 - 8.72.2",
      "nodes": [
        "node_modules/@typescript-eslint/typescript-estree"
      ],
      "fixAvailable": {
        "name": "typescript-eslint",
        "version": "8.76.0",
        "isSemVerMajor": false
      }
    },
    "@typescript-eslint/utils": {
      "name": "@typescript-eslint/utils",
      "severity": "moderate",
      "isDirect": false,
      "via": [
        "@typescript-eslint/typescript-estree"
      ],
      "effects": [
        "@typescript-eslint/eslint-plugin",
        "typescript-eslint"
      ],
      "range": "6.16.0 - 8.72.2",
      "nodes": [
        "node_modules/@typescript-eslint/utils"
      ],
      "fixAvailable": {
        "name": "typescript-eslint",
        "version": "8.76.0",
        "isSemVerMajor": false
      }
    },
    "dependency-cruiser": {
      "name": "dependency-cruiser",
      "severity": "moderate",
      "isDirect": true,
      "via": [
        "semver"
      ],
      "effects": [],
      "range": "8.3.0-beta-1 - 10.1.1 || 17.3.1 - 18.7.1 || 18.8.0-beta-1 - 18.8.0-beta-2",
      "nodes": [
        "node_modules/dependency-cruiser"
      ],
      "fixAvailable": {
        "name": "dependency-cruiser",
        "version": "18.9.1",
        "isSemVerMajor": false
      }
    },
    "eslint": {
      "name": "eslint",
      "severity": "moderate",
      "isDirect": true,
      "via": [
        "minimatch"
      ],
      "effects": [],
      "range": "10.0.0-alpha.0 - 10.14.0",
      "nodes": [
        "node_modules/eslint"
      ],
      "fixAvailable": {
        "name": "eslint",
        "version": "10.17.0",
        "isSemVerMajor": false
      }
    },
    "minimatch": {
      "name": "minimatch",
      "severity": "moderate",
      "isDirect": false,
      "via": [
        {
          "source": 1244623,
          "name": "minimatch",
          "dependency": "minimatch",
          "title": "minimatch has potential denial of service via globparts amplification",
          "url": "https://github.com/advisories/GHSA-g3hv-75wg-m249",
          "severity": "moderate",
          "cwe": [
            "CWE-405"
          ],
          "cvss": {
            "score": 0,
            "vectorString": null
          },
          "range": ">=7.0.0 <11.0.1"
        },
        {
          "source": 1251034,
          "name": "minimatch",
          "dependency": "minimatch",
          "title": "minimatch: minimatch.escape() output matches more or less than the literal input",
          "url": "https://github.com/advisories/GHSA-c859-jr93-m5j4",
          "severity": "moderate",
          "cwe": [
            "CWE-116"
          ],
          "cvss": {
            "score": 5.4,
            "vectorString": "CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:L/I:L/A:N"
          },
          "range": ">=7.4.0 <=11.0.7"
        }
      ],
      "effects": [
        "@eslint/config-array",
        "@stryker-mutator/core",
        "@typescript-eslint/typescript-estree",
        "eslint"
      ],
      "range": "7.0.0 - 11.0.7",
      "nodes": [
        "node_modules/minimatch"
      ],
      "fixAvailable": {
        "name": "typescript-eslint",
        "version": "8.76.0",
        "isSemVerMajor": false
      }
    },
    "qs": {
      "name": "qs",
      "severity": "moderate",
      "isDirect": false,
      "via": [
        {
          "source": 1119502,
          "name": "qs",
          "dependency": "qs",
          "title": "qs has a remotely triggerable DoS: qs.stringify crashes with TypeError on null/undefined entries in comma-format arrays when encodeValuesOnly is set",
          "url": "https://github.com/advisories/GHSA-q8mj-m7cp-5q26",
          "severity": "moderate",
          "cwe": [
            "CWE-476"
          ],
          "cvss": {
            "score": 5.3,
            "vectorString": "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:L"
          },
          "range": ">=6.11.1 <=6.15.1"
        },
        {
          "source": 1158506,
          "name": "qs",
          "dependency": "qs",
          "title": "qs array-limit bypass via bracket-key comma parsing",
          "url": "https://github.com/advisories/GHSA-x5fp-wj9c-mxmx",
          "severity": "moderate",
          "cwe": [
            "CWE-770"
          ],
          "cvss": {
            "score": 3.7,
            "vectorString": "CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:N/I:N/A:L"
          },
          "range": ">=6.14.2 <=6.15.3"
        },
        {
          "source": 1158507,
          "name": "qs",
          "dependency": "qs",
          "title": "qs: Denial of Service via Attacker Controlled isBuffer",
          "url": "https://github.com/advisories/GHSA-4mjr-xmp4-gh2g",
          "severity": "moderate",
          "cwe": [
            "CWE-248",
            "CWE-703"
          ],
          "cvss": {
            "score": 5.3,
            "vectorString": "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:L"
          },
          "range": ">=2.2.5 <6.16.0"
        },
        {
          "source": 1243687,
          "name": "qs",
          "dependency": "qs",
          "title": "qs : qs.stringify with arrayFormat 'comma' throws an uncaught TypeError on array elements carrying a non-callable own toString (DoS)",
          "url": "https://github.com/advisories/GHSA-6pq8-jhm2-2vcw",
          "severity": "moderate",
          "cwe": [
            "CWE-248",
            "CWE-704"
          ],
          "cvss": {
            "score": 5.3,
            "vectorString": "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:L"
          },
          "range": ">=6.7.0 <=6.16.0"
        }
      ],
      "effects": [
        "typed-rest-client"
      ],
      "range": "2.2.5 - 6.16.0",
      "nodes": [
        "node_modules/qs"
      ],
      "fixAvailable": true
    },
    "semver": {
      "name": "semver",
      "severity": "moderate",
      "isDirect": false,
      "via": [
        {
          "source": 1253088,
          "name": "semver",
          "dependency": "semver",
          "title": "node-semver has Regular Expression Denial of Service (ReDoS) in range parsing",
          "url": "https://github.com/advisories/GHSA-rfgr-cjwv-66j6",
          "severity": "moderate",
          "cwe": [
            "CWE-400",
            "CWE-770"
          ],
          "cvss": {
            "score": 6.2,
            "vectorString": "CVSS:3.1/AV:L/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:H"
          },
          "range": ">=7.0.0 <7.8.6"
        }
      ],
      "effects": [
        "dependency-cruiser"
      ],
      "range": "7.0.0 - 7.8.5",
      "nodes": [
        "node_modules/dependency-cruiser/node_modules/semver"
      ],
      "fixAvailable": {
        "name": "dependency-cruiser",
        "version": "18.9.1",
        "isSemVerMajor": false
      }
    },
    "tedious": {
      "name": "tedious",
      "severity": "high",
      "isDirect": false,
      "via": [
        {
          "source": 1252988,
          "name": "tedious",
          "dependency": "tedious",
          "title": "tedious: Infinite Loop in OutgoingMessageStream via ENVCHANGE PACKET_SIZE",
          "url": "https://github.com/advisories/GHSA-2mw9-3rwf-qwcg",
          "severity": "high",
          "cwe": [
            "CWE-1284"
          ],
          "cvss": {
            "score": 0,
            "vectorString": null
          },
          "range": "<=20.4.0"
        }
      ],
      "effects": [],
      "range": "<=20.4.0",
      "nodes": [
        "node_modules/tedious"
      ],
      "fixAvailable": true
    },
    "typed-rest-client": {
      "name": "typed-rest-client",
      "severity": "moderate",
      "isDirect": false,
      "via": [
        "qs"
      ],
      "effects": [],
      "range": "2.3.1 - 3.1.0",
      "nodes": [
        "node_modules/typed-rest-client"
      ],
      "fixAvailable": true
    },
    "typescript-eslint": {
      "name": "typescript-eslint",
      "severity": "moderate",
      "isDirect": true,
      "via": [
        "@typescript-eslint/eslint-plugin",
        "@typescript-eslint/parser",
        "@typescript-eslint/typescript-estree",
        "@typescript-eslint/utils"
      ],
      "effects": [],
      "range": "<=8.72.2",
      "nodes": [
        "node_modules/typescript-eslint"
      ],
      "fixAvailable": {
        "name": "typescript-eslint",
        "version": "8.76.0",
        "isSemVerMajor": false
      }
    }
  },
  "metadata": {
    "vulnerabilities": {
      "info": 0,
      "low": 0,
      "moderate": 15,
      "high": 1,
      "critical": 0,
      "total": 16
    },
    "dependencies": {
      "prod": 197,
      "dev": 332,
      "optional": 27,
      "peer": 0,
      "peerOptional": 0,
      "total": 528
    }
  }
}
```

## Transitive Surface

The generated severity summary counted four string matches. The embedded npm metadata identifies 15 moderate, one high and zero critical findings. A separate production-only `npm audit --package-lock-only --omit=dev --json` on 16 December exited 1 with one high and zero critical. The committed lock resolves mssql 12.7.13 to tedious 20.3.8, within the range of [GHSA-2mw9-3rwf-qwcg](https://github.com/advisories/GHSA-2mw9-3rwf-qwcg). The 18 December results above supersede that audit for the updated dependency graph. See [test evidence](coverage-evidence.md) for the SQL matrix. Independent review remains open.
