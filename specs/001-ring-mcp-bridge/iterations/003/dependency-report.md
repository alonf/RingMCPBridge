# Dependency Report: Iteration 003

**Schema**: v1
**Reviewed**: 2026-12-02
**Baseline Ref**: 4ba7755b0ce0005ea6b115bc0e73d1af864760e9

> **⚠️ Review Evidence Warning** _(Form-vs-Meaning Gap Detected)_
>
> This iteration's task tracking declares **12 completed task(s)**, but the git diff against baseline `4ba7755b0ce0005ea6b115bc0e73d1af864760e9` contains **573 file(s)**.
>
> **Severity**: WARNING
> **Implication**: Review evidence may be incomplete or misleading.
>
> **Possible causes**:
>
> - Implementation work was not committed before scaffolding review artifacts
> - Task status markers in plan.md or review.md do not match actual progress
> - Baseline reference in state.md is stale or incorrect
>
> **Remediation**:
>
> 1. Verify implementation is committed: `git diff 4ba7755b0ce0005ea6b115bc0e73d1af864760e9...HEAD --stat`
> 2. If uncommitted work exists: `git add . && git commit -m "Implementation complete"`
> 3. Re-run scaffolder with `-Force` flag to regenerate review artifacts after commit
> 4. Re-run `validate-governance.ps1` to clear pre-review commit gate error
>
> _See Proposal 073 (Review Evidence Integrity) for background on this validation._

---

## Dependency Delta

| Ecosystem | Package | Prior Version | New Version | Change Type | License | Owning Task |
| --------- | ------- | ------------- | ----------- | ----------- | ------- | ----------- |
| (none) | (none) | none | none | none | unknown | (none) |

## New-to-Project

- none

## Vulnerability Scan

- status: scanned
- tool: npm
- version: 11.9.0
- exit_code: 1
- high_critical_findings: 28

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
        "version": "8.74.0",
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
      "effects": [
        "@typescript-eslint/eslint-plugin"
      ],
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
        "version": "8.74.0",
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
        "typescript-eslint"
      ],
      "range": "6.16.0 - 8.72.2",
      "nodes": [
        "node_modules/@typescript-eslint/utils"
      ],
      "fixAvailable": {
        "name": "typescript-eslint",
        "version": "8.74.0",
        "isSemVerMajor": false
      }
    },
    "cross-spawn": {
      "name": "cross-spawn",
      "severity": "critical",
      "isDirect": false,
      "via": [
        {
          "source": 1250823,
          "name": "cross-spawn",
          "dependency": "cross-spawn",
          "title": "cross-spawn: Command injection on Windows when spawning batch files",
          "url": "https://github.com/advisories/GHSA-ghv9-86vm-4v8m",
          "severity": "critical",
          "cwe": [
            "CWE-78"
          ],
          "cvss": {
            "score": 0,
            "vectorString": null
          },
          "range": ">=7.0.0 <7.1.0"
        }
      ],
      "effects": [],
      "range": "7.0.0 - 7.0.6",
      "nodes": [
        "node_modules/cross-spawn"
      ],
      "fixAvailable": true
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
        "version": "10.16.0",
        "isSemVerMajor": false
      }
    },
    "ip": {
      "name": "ip",
      "severity": "high",
      "isDirect": false,
      "via": [
        {
          "source": 1101851,
          "name": "ip",
          "dependency": "ip",
          "title": "ip SSRF improper categorization in isPublic",
          "url": "https://github.com/advisories/GHSA-2p57-rm9w-gvfp",
          "severity": "high",
          "cwe": [
            "CWE-918"
          ],
          "cvss": {
            "score": 8.1,
            "vectorString": "CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:H/I:H/A:H"
          },
          "range": "<=2.0.1"
        }
      ],
      "effects": [
        "werift"
      ],
      "range": "*",
      "nodes": [
        "node_modules/ip"
      ],
      "fixAvailable": {
        "name": "ring-client-api",
        "version": "9.13.0",
        "isSemVerMajor": true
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
      "fixAvailable": false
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
    "ring-client-api": {
      "name": "ring-client-api",
      "severity": "high",
      "isDirect": true,
      "via": [
        "werift"
      ],
      "effects": [],
      "range": "11.0.1 - 14.3.0",
      "nodes": [
        "node_modules/ring-client-api"
      ],
      "fixAvailable": {
        "name": "ring-client-api",
        "version": "9.13.0",
        "isSemVerMajor": true
      }
    },
    "tar": {
      "name": "tar",
      "severity": "high",
      "isDirect": false,
      "via": [
        {
          "source": 1251052,
          "name": "tar",
          "dependency": "tar",
          "title": "node-tar UnpackSync never completes sync-stream extraction after any failing entry (PEND/UNPEND imbalance)",
          "url": "https://github.com/advisories/GHSA-25mm-r35j-6hgm",
          "severity": "high",
          "cwe": [
            "CWE-667",
            "CWE-696",
            "CWE-911"
          ],
          "cvss": {
            "score": 0,
            "vectorString": null
          },
          "range": ">=7.5.22 <8.0.0"
        },
        {
          "source": 1251100,
          "name": "tar",
          "dependency": "tar",
          "title": "node-tar: Symlink containment bypass via nested symlink + '..' (lexical linkpath check)",
          "url": "https://github.com/advisories/GHSA-mhqm-9wj8-w7r4",
          "severity": "high",
          "cwe": [
            "CWE-22",
            "CWE-59"
          ],
          "cvss": {
            "score": 0,
            "vectorString": null
          },
          "range": "<8.0.0"
        },
        {
          "source": 1251101,
          "name": "tar",
          "dependency": "tar",
          "title": "node-tar: Symlink linkpath containment bypass via entry paths ending in '/.'",
          "url": "https://github.com/advisories/GHSA-jmj2-9c5q-vw73",
          "severity": "high",
          "cwe": [
            "CWE-22"
          ],
          "cvss": {
            "score": 0,
            "vectorString": null
          },
          "range": ">=7.5.5 <8.0.0"
        },
        {
          "source": 1251102,
          "name": "tar",
          "dependency": "tar",
          "title": "node-tar: SymbolicLink extraction escapes the extraction directory on non-Windows hosts via a backslash separator differential",
          "url": "https://github.com/advisories/GHSA-hqgx-p3r3-2cfg",
          "severity": "high",
          "cwe": [
            "CWE-22",
            "CWE-59"
          ],
          "cvss": {
            "score": 0,
            "vectorString": null
          },
          "range": "<8.0.0"
        },
        {
          "source": 1251103,
          "name": "tar",
          "dependency": "tar",
          "title": "node-tar: Symlink linkpath escape check is lexical: '..' after an in-archive symlink creates symlinks outside the extraction directory",
          "url": "https://github.com/advisories/GHSA-gvrf-jx37-rjv5",
          "severity": "high",
          "cwe": [
            "CWE-22",
            "CWE-59"
          ],
          "cvss": {
            "score": 0,
            "vectorString": null
          },
          "range": "<8.0.0"
        },
        {
          "source": 1251104,
          "name": "tar",
          "dependency": "tar",
          "title": "node-tar: Nested symlink target can escape node-tar extraction root",
          "url": "https://github.com/advisories/GHSA-6wwr-g865-f46r",
          "severity": "high",
          "cwe": [
            "CWE-59"
          ],
          "cvss": {
            "score": 0,
            "vectorString": null
          },
          "range": ">=7.5.22 <8.0.0"
        },
        {
          "source": 1251105,
          "name": "tar",
          "dependency": "tar",
          "title": "node-tar: Symlink target escapes the extraction directory through an in-archive symlink chain",
          "url": "https://github.com/advisories/GHSA-4pf9-5fpx-xmr6",
          "severity": "high",
          "cwe": [
            "CWE-22",
            "CWE-59"
          ],
          "cvss": {
            "score": 0,
            "vectorString": null
          },
          "range": ">=7.5.5 <8.0.0"
        },
        {
          "source": 1251106,
          "name": "tar",
          "dependency": "tar",
          "title": "node-tar: Symlink containment bypass via chained symlinks lets tar.x() create links that resolve outside the extraction directory (regression since 7.5.5)",
          "url": "https://github.com/advisories/GHSA-3wwj-8j6r-q339",
          "severity": "high",
          "cwe": [
            "CWE-22",
            "CWE-59"
          ],
          "cvss": {
            "score": 0,
            "vectorString": null
          },
          "range": ">=7.5.5 <8.0.0"
        },
        {
          "source": 1251107,
          "name": "tar",
          "dependency": "tar",
          "title": "node-tar async extraction deadlocks permanently when an entry's linkpath is a hierarchical relative of its own path",
          "url": "https://github.com/advisories/GHSA-98v3-7xjr-fg83",
          "severity": "high",
          "cwe": [
            "CWE-667",
            "CWE-833"
          ],
          "cvss": {
            "score": 0,
            "vectorString": null
          },
          "range": ">=7.5.22 <8.0.0"
        },
        {
          "source": 1251110,
          "name": "tar",
          "dependency": "tar",
          "title": "node-tar: Incomplete NUL-byte truncation in ustar, GNU, and PAX names causes name differentials and async crashes",
          "url": "https://github.com/advisories/GHSA-wpwg-r92p-fjjh",
          "severity": "high",
          "cwe": [
            "CWE-158"
          ],
          "cvss": {
            "score": 0,
            "vectorString": null
          },
          "range": "<8.0.0"
        },
        {
          "source": 1251111,
          "name": "tar",
          "dependency": "tar",
          "title": "node-tar parses PAX extended headers by newline-splitting instead of length-delimiting, causing record dropping and forged-field injection",
          "url": "https://github.com/advisories/GHSA-rgjp-p5j7-w36x",
          "severity": "high",
          "cwe": [
            "CWE-20",
            "CWE-436"
          ],
          "cvss": {
            "score": 0,
            "vectorString": null
          },
          "range": ">=7.5.0 <8.0.0"
        },
        {
          "source": 1251112,
          "name": "tar",
          "dependency": "tar",
          "title": "node-tar: Archive framing differential from PAX size still being applied to GNU/PAX meta entries via ReadEntry and related size/precedence inconsistencies",
          "url": "https://github.com/advisories/GHSA-qv2w-fc3h-pm27",
          "severity": "high",
          "cwe": [
            "CWE-436"
          ],
          "cvss": {
            "score": 0,
            "vectorString": null
          },
          "range": "<8.0.0"
        },
        {
          "source": 1251113,
          "name": "tar",
          "dependency": "tar",
          "title": "node-tar: ReadEntry pending PAX size reapplication permits metadata-body file smuggling ",
          "url": "https://github.com/advisories/GHSA-p96f-8xj2-g85p",
          "severity": "moderate",
          "cwe": [
            "CWE-436"
          ],
          "cvss": {
            "score": 0,
            "vectorString": null
          },
          "range": ">=7.0.0 <8.0.0"
        },
        {
          "source": 1251114,
          "name": "tar",
          "dependency": "tar",
          "title": "node-tar: Newline injection in PAX extended-header records enables entry-attribute forgery (path overwrite → npm postinstall RCE on Windows)",
          "url": "https://github.com/advisories/GHSA-mpg7-vg3p-wc3m",
          "severity": "high",
          "cwe": [
            "CWE-22",
            "CWE-93"
          ],
          "cvss": {
            "score": 0,
            "vectorString": null
          },
          "range": "<8.0.0"
        },
        {
          "source": 1251115,
          "name": "tar",
          "dependency": "tar",
          "title": "node-tar: Global PAX extended header injects attacker-controlled linkpath into tar.Parser entries, bypassing strict-mode validation",
          "url": "https://github.com/advisories/GHSA-ffhw-4r4q-5cwv",
          "severity": "high",
          "cwe": [
            "CWE-20",
            "CWE-345"
          ],
          "cvss": {
            "score": 0,
            "vectorString": null
          },
          "range": "<8.0.0"
        },
        {
          "source": 1251116,
          "name": "tar",
          "dependency": "tar",
          "title": "node-tar: A small archive exhausts memory or CPU through path-reservation bookkeeping",
          "url": "https://github.com/advisories/GHSA-7c32-79xj-j3jp",
          "severity": "high",
          "cwe": [
            "CWE-401",
            "CWE-407",
            "CWE-770"
          ],
          "cvss": {
            "score": 0,
            "vectorString": null
          },
          "range": "<8.0.2"
        },
        {
          "source": 1251117,
          "name": "tar",
          "dependency": "tar",
          "title": "node-tar crashes the process with an uncaught exception on a 4-byte zstd magic header when the Node runtime lacks native zstd",
          "url": "https://github.com/advisories/GHSA-72fp-85cc-g945",
          "severity": "high",
          "cwe": [
            "CWE-248",
            "CWE-755"
          ],
          "cvss": {
            "score": 0,
            "vectorString": null
          },
          "range": ">=7.5.22 <8.0.0"
        },
        {
          "source": 1251118,
          "name": "tar",
          "dependency": "tar",
          "title": "node-tar: Non-finite PAX size (Infinity) bypasses validation, causing extraction entry loss and an uncaught exception when re-packing",
          "url": "https://github.com/advisories/GHSA-ph3c-p786-j4rp",
          "severity": "high",
          "cwe": [
            "CWE-1284"
          ],
          "cvss": {
            "score": 0,
            "vectorString": null
          },
          "range": ">=7.0.0 <7.5.24"
        }
      ],
      "effects": [],
      "range": "<=8.0.1",
      "nodes": [
        "node_modules/tar"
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
        "version": "8.74.0",
        "isSemVerMajor": false
      }
    },
    "werift": {
      "name": "werift",
      "severity": "high",
      "isDirect": false,
      "via": [
        "ip"
      ],
      "effects": [
        "ring-client-api"
      ],
      "range": "<=0.24.0",
      "nodes": [
        "node_modules/werift"
      ],
      "fixAvailable": {
        "name": "ring-client-api",
        "version": "9.13.0",
        "isSemVerMajor": true
      }
    },
    "ws": {
      "name": "ws",
      "severity": "high",
      "isDirect": true,
      "via": [
        {
          "source": 1251030,
          "name": "ws",
          "dependency": "ws",
          "title": "ws: Memory exhaustion DoS via unbounded automatic pong responses",
          "url": "https://github.com/advisories/GHSA-37g9-w4hg-h9qr",
          "severity": "high",
          "cwe": [
            "CWE-400",
            "CWE-770"
          ],
          "cvss": {
            "score": 7.5,
            "vectorString": "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:H"
          },
          "range": ">=8.0.0 <8.23.0"
        }
      ],
      "effects": [],
      "range": "8.0.0 - 8.22.2",
      "nodes": [
        "node_modules/ws"
      ],
      "fixAvailable": {
        "name": "ws",
        "version": "8.23.1",
        "isSemVerMajor": false
      }
    }
  },
  "metadata": {
    "vulnerabilities": {
      "info": 0,
      "low": 0,
      "moderate": 13,
      "high": 5,
      "critical": 1,
      "total": 19
    },
    "dependencies": {
      "prod": 248,
      "dev": 331,
      "optional": 27,
      "peer": 0,
      "peerOptional": 0,
      "total": 578
    }
  }
}
```

## Transitive Surface

- unresolved | No lockfile- or tool-backed transitive resolution signal was captured in v1.
