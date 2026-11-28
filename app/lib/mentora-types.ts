/**
 * Program IDL in camelCase format in order to be used in JS/TS.
 *
 * Note that this is only a type helper and is not the actual IDL. The original
 * IDL can be found at `target/idl/mentora.json`.
 */
export type Mentora = {
  "address": "DLwrQyngJKDJzKtHegFKuLZTGkHwLtPYHeoHXuof3fXp",
  "metadata": {
    "name": "mentora",
    "version": "0.1.0",
    "spec": "0.1.0",
    "description": "Created with Anchor"
  },
  "docs": [
    "Mentora: royalties for the people who taught the AI.",
    "Every payment for using an agent is split between the company and the experts",
    "who contributed the knowledge, and an expert's percentage cannot be",
    "changed without their signature."
  ],
  "instructions": [
    {
      "name": "acceptContribution",
      "discriminator": [
        41,
        83,
        155,
        126,
        236,
        90,
        221,
        17
      ],
      "accounts": [
        {
          "name": "expert",
          "docs": [
            "The expert signs: declares the knowledge is theirs and accepts the share."
          ],
          "signer": true,
          "relations": [
            "contribution"
          ]
        },
        {
          "name": "agent",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  103,
                  101,
                  110,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "agent.company",
                "account": "agent"
              },
              {
                "kind": "account",
                "path": "agent.agentId",
                "account": "agent"
              }
            ]
          },
          "relations": [
            "contribution"
          ]
        },
        {
          "name": "contribution",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  116,
                  114,
                  105,
                  98,
                  117,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "agent"
              },
              {
                "kind": "account",
                "path": "contribution.index",
                "account": "contribution"
              }
            ]
          }
        }
      ],
      "args": []
    },
    {
      "name": "acceptShareChange",
      "discriminator": [
        53,
        1,
        120,
        104,
        77,
        70,
        32,
        237
      ],
      "accounts": [
        {
          "name": "signer",
          "signer": true
        },
        {
          "name": "agent",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  103,
                  101,
                  110,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "agent.company",
                "account": "agent"
              },
              {
                "kind": "account",
                "path": "agent.agentId",
                "account": "agent"
              }
            ]
          },
          "relations": [
            "contribution"
          ]
        },
        {
          "name": "contribution",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  116,
                  114,
                  105,
                  98,
                  117,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "agent"
              },
              {
                "kind": "account",
                "path": "contribution.index",
                "account": "contribution"
              }
            ]
          }
        }
      ],
      "args": []
    },
    {
      "name": "claimCompany",
      "discriminator": [
        128,
        209,
        21,
        185,
        156,
        146,
        243,
        21
      ],
      "accounts": [
        {
          "name": "company",
          "writable": true,
          "signer": true,
          "relations": [
            "agent"
          ]
        },
        {
          "name": "agent",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  103,
                  101,
                  110,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "agent.company",
                "account": "agent"
              },
              {
                "kind": "account",
                "path": "agent.agentId",
                "account": "agent"
              }
            ]
          }
        }
      ],
      "args": []
    },
    {
      "name": "claimExpert",
      "discriminator": [
        169,
        118,
        32,
        167,
        179,
        6,
        81,
        52
      ],
      "accounts": [
        {
          "name": "expert",
          "writable": true,
          "signer": true,
          "relations": [
            "contribution"
          ]
        },
        {
          "name": "agent",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  103,
                  101,
                  110,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "agent.company",
                "account": "agent"
              },
              {
                "kind": "account",
                "path": "agent.agentId",
                "account": "agent"
              }
            ]
          },
          "relations": [
            "contribution"
          ]
        },
        {
          "name": "contribution",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  116,
                  114,
                  105,
                  98,
                  117,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "agent"
              },
              {
                "kind": "account",
                "path": "contribution.index",
                "account": "contribution"
              }
            ]
          }
        }
      ],
      "args": []
    },
    {
      "name": "payUse",
      "discriminator": [
        156,
        76,
        204,
        212,
        16,
        125,
        51,
        208
      ],
      "accounts": [
        {
          "name": "client",
          "writable": true,
          "signer": true
        },
        {
          "name": "agent",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  103,
                  101,
                  110,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "agent.company",
                "account": "agent"
              },
              {
                "kind": "account",
                "path": "agent.agentId",
                "account": "agent"
              }
            ]
          }
        },
        {
          "name": "receipt",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  101,
                  99,
                  101,
                  105,
                  112,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "agent"
              },
              {
                "kind": "account",
                "path": "agent.totalUses",
                "account": "agent"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "proposeContribution",
      "discriminator": [
        218,
        94,
        47,
        45,
        229,
        194,
        134,
        27
      ],
      "accounts": [
        {
          "name": "company",
          "docs": [
            "The company proposes the contribution and pays for the account."
          ],
          "writable": true,
          "signer": true,
          "relations": [
            "agent"
          ]
        },
        {
          "name": "agent",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  103,
                  101,
                  110,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "agent.company",
                "account": "agent"
              },
              {
                "kind": "account",
                "path": "agent.agentId",
                "account": "agent"
              }
            ]
          }
        },
        {
          "name": "contribution",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  116,
                  114,
                  105,
                  98,
                  117,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "agent"
              },
              {
                "kind": "account",
                "path": "agent.contributionsCount",
                "account": "agent"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "expert",
          "type": "pubkey"
        },
        {
          "name": "knowledgeHash",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        },
        {
          "name": "bps",
          "type": "u16"
        }
      ]
    },
    {
      "name": "proposeShareChange",
      "discriminator": [
        27,
        165,
        250,
        38,
        202,
        223,
        184,
        243
      ],
      "accounts": [
        {
          "name": "proposer",
          "docs": [
            "The company or the expert."
          ],
          "signer": true
        },
        {
          "name": "agent",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  103,
                  101,
                  110,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "agent.company",
                "account": "agent"
              },
              {
                "kind": "account",
                "path": "agent.agentId",
                "account": "agent"
              }
            ]
          },
          "relations": [
            "contribution"
          ]
        },
        {
          "name": "contribution",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  116,
                  114,
                  105,
                  98,
                  117,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "agent"
              },
              {
                "kind": "account",
                "path": "contribution.index",
                "account": "contribution"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "newBps",
          "type": "u16"
        }
      ]
    },
    {
      "name": "registerAgent",
      "discriminator": [
        135,
        157,
        66,
        195,
        2,
        113,
        175,
        30
      ],
      "accounts": [
        {
          "name": "company",
          "writable": true,
          "signer": true
        },
        {
          "name": "agent",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  103,
                  101,
                  110,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "company"
              },
              {
                "kind": "arg",
                "path": "agentId"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "agentId",
          "type": "u64"
        },
        {
          "name": "name",
          "type": "string"
        },
        {
          "name": "priceLamports",
          "type": "u64"
        }
      ]
    },
    {
      "name": "rejectShareChange",
      "discriminator": [
        44,
        245,
        61,
        213,
        69,
        209,
        223,
        247
      ],
      "accounts": [
        {
          "name": "signer",
          "signer": true
        },
        {
          "name": "agent",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  103,
                  101,
                  110,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "agent.company",
                "account": "agent"
              },
              {
                "kind": "account",
                "path": "agent.agentId",
                "account": "agent"
              }
            ]
          },
          "relations": [
            "contribution"
          ]
        },
        {
          "name": "contribution",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  116,
                  114,
                  105,
                  98,
                  117,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "agent"
              },
              {
                "kind": "account",
                "path": "contribution.index",
                "account": "contribution"
              }
            ]
          }
        }
      ],
      "args": []
    },
    {
      "name": "transferShare",
      "discriminator": [
        127,
        220,
        247,
        203,
        192,
        54,
        68,
        80
      ],
      "accounts": [
        {
          "name": "expert",
          "signer": true,
          "relations": [
            "contribution"
          ]
        },
        {
          "name": "contribution",
          "writable": true
        }
      ],
      "args": [
        {
          "name": "newExpert",
          "type": "pubkey"
        }
      ]
    }
  ],
  "accounts": [
    {
      "name": "agent",
      "discriminator": [
        47,
        166,
        112,
        147,
        155,
        197,
        86,
        7
      ]
    },
    {
      "name": "contribution",
      "discriminator": [
        182,
        187,
        14,
        111,
        72,
        167,
        242,
        212
      ]
    },
    {
      "name": "receipt",
      "discriminator": [
        39,
        154,
        73,
        106,
        80,
        102,
        145,
        153
      ]
    }
  ],
  "errors": [
    {
      "code": 6000,
      "name": "nameTooLong",
      "msg": "The agent name is longer than 32 characters"
    },
    {
      "code": 6001,
      "name": "invalidPrice",
      "msg": "The price per use must be greater than zero"
    },
    {
      "code": 6002,
      "name": "invalidShare",
      "msg": "The share must be between 0.01% and 100%"
    },
    {
      "code": 6003,
      "name": "shareOverflow",
      "msg": "The experts' shares would add up to more than 100%"
    },
    {
      "code": 6004,
      "name": "expertSignatureRequired",
      "msg": "Only the expert who owns this contribution can authorize this"
    },
    {
      "code": 6005,
      "name": "companySignatureRequired",
      "msg": "Only the company that owns the agent can do this"
    },
    {
      "code": 6006,
      "name": "nothingToClaim",
      "msg": "There is nothing to claim"
    },
    {
      "code": 6007,
      "name": "mathOverflow",
      "msg": "Arithmetic error"
    },
    {
      "code": 6008,
      "name": "notAccepted",
      "msg": "The expert has not accepted this contribution yet"
    },
    {
      "code": 6009,
      "name": "alreadyAccepted",
      "msg": "This contribution was already accepted"
    },
    {
      "code": 6010,
      "name": "noProposal",
      "msg": "There is no pending share change proposal"
    },
    {
      "code": 6011,
      "name": "notAParty",
      "msg": "Only the company or the expert of this contribution can do this"
    }
  ],
  "types": [
    {
      "name": "agent",
      "docs": [
        "An AI agent published by a company. This account also holds",
        "the funds paid by clients until each party claims them."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "company",
            "docs": [
              "Company that owns the agent."
            ],
            "type": "pubkey"
          },
          {
            "name": "agentId",
            "docs": [
              "Identifier chosen by the company (allows several agents)."
            ],
            "type": "u64"
          },
          {
            "name": "name",
            "docs": [
              "Display name of the agent."
            ],
            "type": "string"
          },
          {
            "name": "priceLamports",
            "docs": [
              "Price per use, in lamports."
            ],
            "type": "u64"
          },
          {
            "name": "expertBpsTotal",
            "docs": [
              "Sum of all accepted expert shares, in basis points (10000 = 100%)."
            ],
            "type": "u16"
          },
          {
            "name": "contributionsCount",
            "docs": [
              "Number of contributions created (accepted or not)."
            ],
            "type": "u16"
          },
          {
            "name": "totalUses",
            "docs": [
              "Paid uses so far."
            ],
            "type": "u64"
          },
          {
            "name": "totalRevenue",
            "docs": [
              "Total revenue, in lamports."
            ],
            "type": "u64"
          },
          {
            "name": "companyPending",
            "docs": [
              "What the company can claim."
            ],
            "type": "u64"
          },
          {
            "name": "accPerBps",
            "docs": [
              "Accumulator: lamports earned per expert basis point, scaled by PRECISION."
            ],
            "type": "u128"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "contribution",
      "docs": [
        "An expert's knowledge contribution and their share of the revenue."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "agent",
            "type": "pubkey"
          },
          {
            "name": "index",
            "docs": [
              "Contribution number within the agent."
            ],
            "type": "u16"
          },
          {
            "name": "expert",
            "docs": [
              "Who earns the royalties. Can be transferred with `transfer_share`."
            ],
            "type": "pubkey"
          },
          {
            "name": "knowledgeHash",
            "docs": [
              "SHA-256 hash of the contributed knowledge: proof of authorship and date."
            ],
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "bps",
            "docs": [
              "The expert's share in basis points."
            ],
            "type": "u16"
          },
          {
            "name": "accepted",
            "docs": [
              "False until the expert accepts the contribution with their signature."
            ],
            "type": "bool"
          },
          {
            "name": "proposedBps",
            "docs": [
              "Share proposed and not yet accepted by the other party (0 = no proposal)."
            ],
            "type": "u16"
          },
          {
            "name": "proposedBy",
            "docs": [
              "Who made the proposal: the company or the expert."
            ],
            "type": "pubkey"
          },
          {
            "name": "accSnapshot",
            "docs": [
              "Value of the agent accumulator the last time this contribution was settled."
            ],
            "type": "u128"
          },
          {
            "name": "pending",
            "docs": [
              "Royalties already settled and not yet claimed."
            ],
            "type": "u64"
          },
          {
            "name": "totalEarned",
            "docs": [
              "Total earned over time."
            ],
            "type": "u64"
          },
          {
            "name": "registeredAt",
            "type": "i64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "receipt",
      "docs": [
        "Receipt of one paid use. The agent service verifies it before answering."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "agent",
            "type": "pubkey"
          },
          {
            "name": "client",
            "type": "pubkey"
          },
          {
            "name": "useIndex",
            "type": "u64"
          },
          {
            "name": "amount",
            "type": "u64"
          },
          {
            "name": "paidAt",
            "type": "i64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    }
  ],
  "constants": [
    {
      "name": "agentSeed",
      "type": "bytes",
      "value": "[97, 103, 101, 110, 116]"
    },
    {
      "name": "bpsDenominator",
      "docs": [
        "10000 basis points = 100%."
      ],
      "type": "u16",
      "value": "10000"
    },
    {
      "name": "contributionSeed",
      "type": "bytes",
      "value": "[99, 111, 110, 116, 114, 105, 98, 117, 116, 105, 111, 110]"
    },
    {
      "name": "receiptSeed",
      "type": "bytes",
      "value": "[114, 101, 99, 101, 105, 112, 116]"
    }
  ]
};
