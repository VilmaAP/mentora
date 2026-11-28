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
    "Mentora: regalías para quien le enseñó a la IA.",
    "Cada pago por usar un agente se reparte solo entre la empresa y los expertos",
    "que aportaron el conocimiento, y el porcentaje de un experto no se puede",
    "cambiar sin su firma."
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
            "La experta firma: declara que el conocimiento es suyo y acepta el porcentaje."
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
            "La empresa propone el aporte y paga la creación de la cuenta."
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
            "La empresa o la experta."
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
      "msg": "El nombre del agente supera los 32 caracteres"
    },
    {
      "code": 6001,
      "name": "invalidPrice",
      "msg": "El precio por uso debe ser mayor que cero"
    },
    {
      "code": 6002,
      "name": "invalidShare",
      "msg": "El porcentaje debe ser mayor que cero"
    },
    {
      "code": 6003,
      "name": "shareOverflow",
      "msg": "La suma de los porcentajes de los expertos supera el 100 %"
    },
    {
      "code": 6004,
      "name": "expertSignatureRequired",
      "msg": "Solo el experto dueño de este aporte puede autorizar esta operación"
    },
    {
      "code": 6005,
      "name": "companySignatureRequired",
      "msg": "Solo la empresa dueña del agente puede hacer esta operación"
    },
    {
      "code": 6006,
      "name": "nothingToClaim",
      "msg": "No hay fondos para retirar"
    },
    {
      "code": 6007,
      "name": "mathOverflow",
      "msg": "Error aritmético"
    },
    {
      "code": 6008,
      "name": "notAccepted",
      "msg": "La experta todavía no acepta este aporte"
    },
    {
      "code": 6009,
      "name": "alreadyAccepted",
      "msg": "Este aporte ya fue aceptado"
    },
    {
      "code": 6010,
      "name": "noProposal",
      "msg": "No hay ninguna propuesta de cambio pendiente"
    },
    {
      "code": 6011,
      "name": "notAParty",
      "msg": "Solo la empresa o la experta de este aporte pueden hacer esta operación"
    }
  ],
  "types": [
    {
      "name": "agent",
      "docs": [
        "Un agente de IA publicado por una empresa. Esta cuenta también guarda",
        "los fondos que pagan los clientes hasta que cada parte los retira."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "company",
            "docs": [
              "Empresa dueña del agente."
            ],
            "type": "pubkey"
          },
          {
            "name": "agentId",
            "docs": [
              "Identificador elegido por la empresa (permite tener varios agentes)."
            ],
            "type": "u64"
          },
          {
            "name": "name",
            "docs": [
              "Nombre visible del agente."
            ],
            "type": "string"
          },
          {
            "name": "priceLamports",
            "docs": [
              "Precio por uso, en lamports."
            ],
            "type": "u64"
          },
          {
            "name": "expertBpsTotal",
            "docs": [
              "Suma de los porcentajes de todos los expertos, en puntos base (10000 = 100 %)."
            ],
            "type": "u16"
          },
          {
            "name": "contributionsCount",
            "docs": [
              "Cantidad de aportes registrados."
            ],
            "type": "u16"
          },
          {
            "name": "totalUses",
            "docs": [
              "Usos pagados hasta ahora."
            ],
            "type": "u64"
          },
          {
            "name": "totalRevenue",
            "docs": [
              "Total recaudado, en lamports."
            ],
            "type": "u64"
          },
          {
            "name": "companyPending",
            "docs": [
              "Lo que la empresa puede retirar."
            ],
            "type": "u64"
          },
          {
            "name": "accPerBps",
            "docs": [
              "Acumulador: lamports ganados por cada punto base de experto, escalado por PRECISION."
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
        "El aporte de conocimiento de un experto y su participación en los ingresos."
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
              "Número de aporte dentro del agente."
            ],
            "type": "u16"
          },
          {
            "name": "expert",
            "docs": [
              "Quien cobra las regalías. Puede cederse con `transfer_share`."
            ],
            "type": "pubkey"
          },
          {
            "name": "knowledgeHash",
            "docs": [
              "Huella digital (SHA-256) del conocimiento aportado: prueba de autoría y fecha."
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
              "Porcentaje del experto en puntos base."
            ],
            "type": "u16"
          },
          {
            "name": "accepted",
            "docs": [
              "Falso mientras la experta no haya aceptado el aporte con su firma."
            ],
            "type": "bool"
          },
          {
            "name": "proposedBps",
            "docs": [
              "Porcentaje propuesto y aún no aceptado por la otra parte (0 = no hay propuesta)."
            ],
            "type": "u16"
          },
          {
            "name": "proposedBy",
            "docs": [
              "Quién hizo la propuesta: la empresa o la experta."
            ],
            "type": "pubkey"
          },
          {
            "name": "accSnapshot",
            "docs": [
              "Valor del acumulador del agente la última vez que se liquidó este aporte."
            ],
            "type": "u128"
          },
          {
            "name": "pending",
            "docs": [
              "Regalías ya liquidadas y aún no retiradas."
            ],
            "type": "u64"
          },
          {
            "name": "totalEarned",
            "docs": [
              "Total histórico ganado."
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
        "Recibo de un uso pagado. El servicio del agente lo verifica antes de responder."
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
        "10000 puntos base = 100 %."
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
