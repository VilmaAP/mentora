use {
    anchor_lang::{
        prelude::Pubkey,
        solana_program::{instruction::Instruction, system_program},
        AccountDeserialize, InstructionData, ToAccountMetas,
    },
    litesvm::LiteSVM,
    mentora::{
        constants::{AGENT_SEED, CONTRIBUTION_SEED, RECEIPT_SEED},
        state::{Agent, Contribution, Receipt},
    },
    solana_keypair::Keypair,
    solana_message::{Message, VersionedMessage},
    solana_signer::Signer,
    solana_transaction::versioned::VersionedTransaction,
};

const AGENT_ID: u64 = 1;
const PRICE: u64 = 1_000_000; // 0,001 SOL por uso
const SOL: u64 = 1_000_000_000;

fn setup() -> LiteSVM {
    let mut svm = LiteSVM::new();
    let bytes = include_bytes!(concat!(env!("CARGO_TARGET_TMPDIR"), "/../deploy/mentora.so"));
    svm.add_program(mentora::id(), bytes).unwrap();
    svm
}

/// Envía una instrucción; el primer firmante paga la comisión.
fn send(svm: &mut LiteSVM, ix: Instruction, signers: &[&Keypair]) -> bool {
    svm.expire_blockhash();
    let blockhash = svm.latest_blockhash();
    let msg = Message::new_with_blockhash(&[ix], Some(&signers[0].pubkey()), &blockhash);
    let tx = VersionedTransaction::try_new(VersionedMessage::Legacy(msg), signers).unwrap();
    svm.send_transaction(tx).is_ok()
}

fn agent_pda(company: &Pubkey) -> Pubkey {
    Pubkey::find_program_address(
        &[AGENT_SEED, company.as_ref(), &AGENT_ID.to_le_bytes()],
        &mentora::id(),
    )
    .0
}

fn contribution_pda(agent: &Pubkey, index: u16) -> Pubkey {
    Pubkey::find_program_address(
        &[CONTRIBUTION_SEED, agent.as_ref(), &index.to_le_bytes()],
        &mentora::id(),
    )
    .0
}

fn receipt_pda(agent: &Pubkey, use_index: u64) -> Pubkey {
    Pubkey::find_program_address(
        &[RECEIPT_SEED, agent.as_ref(), &use_index.to_le_bytes()],
        &mentora::id(),
    )
    .0
}

fn read<T: AccountDeserialize>(svm: &LiteSVM, key: &Pubkey) -> T {
    let account = svm.get_account(key).unwrap();
    let mut data: &[u8] = &account.data;
    T::try_deserialize(&mut data).unwrap()
}

fn ix<A: ToAccountMetas, D: InstructionData>(accounts: A, data: D) -> Instruction {
    Instruction::new_with_bytes(mentora::id(), &data.data(), accounts.to_account_metas(None))
}

fn register_agent(svm: &mut LiteSVM, company: &Keypair, name: &str) -> bool {
    send(
        svm,
        ix(
            mentora::accounts::RegisterAgent {
                company: company.pubkey(),
                agent: agent_pda(&company.pubkey()),
                system_program: system_program::ID,
            },
            mentora::instruction::RegisterAgent {
                agent_id: AGENT_ID,
                name: name.to_string(),
                price_lamports: PRICE,
            },
        ),
        &[company],
    )
}

fn pay_use(svm: &mut LiteSVM, client: &Keypair, agent: &Pubkey) -> bool {
    let uses = read::<Agent>(svm, agent).total_uses;
    send(
        svm,
        ix(
            mentora::accounts::PayUse {
                client: client.pubkey(),
                agent: *agent,
                receipt: receipt_pda(agent, uses),
                system_program: system_program::ID,
            },
            mentora::instruction::PayUse {},
        ),
        &[client],
    )
}

/// La empresa propone el aporte `index` para `expert`.
fn propose(
    svm: &mut LiteSVM,
    company: &Keypair,
    agent: &Pubkey,
    index: u16,
    expert: Pubkey,
    bps: u16,
) -> bool {
    send(
        svm,
        ix(
            mentora::accounts::ProposeContribution {
                company: company.pubkey(),
                agent: *agent,
                contribution: contribution_pda(agent, index),
                system_program: system_program::ID,
            },
            mentora::instruction::ProposeContribution { expert, knowledge_hash: [7u8; 32], bps },
        ),
        &[company],
    )
}

fn accept(svm: &mut LiteSVM, expert: &Keypair, agent: &Pubkey, index: u16) -> bool {
    send(
        svm,
        ix(
            mentora::accounts::AcceptContribution {
                expert: expert.pubkey(),
                agent: *agent,
                contribution: contribution_pda(agent, index),
            },
            mentora::instruction::AcceptContribution {},
        ),
        &[expert],
    )
}

fn propose_change(svm: &mut LiteSVM, who: &Keypair, agent: &Pubkey, index: u16, new_bps: u16) -> bool {
    send(
        svm,
        ix(
            mentora::accounts::ProposeShareChange {
                proposer: who.pubkey(),
                agent: *agent,
                contribution: contribution_pda(agent, index),
            },
            mentora::instruction::ProposeShareChange { new_bps },
        ),
        &[who],
    )
}

fn accept_change(svm: &mut LiteSVM, who: &Keypair, agent: &Pubkey, index: u16) -> bool {
    send(
        svm,
        ix(
            mentora::accounts::ResolveShareChange {
                signer: who.pubkey(),
                agent: *agent,
                contribution: contribution_pda(agent, index),
            },
            mentora::instruction::AcceptShareChange {},
        ),
        &[who],
    )
}

fn reject_change(svm: &mut LiteSVM, who: &Keypair, agent: &Pubkey, index: u16) -> bool {
    send(
        svm,
        ix(
            mentora::accounts::ResolveShareChange {
                signer: who.pubkey(),
                agent: *agent,
                contribution: contribution_pda(agent, index),
            },
            mentora::instruction::RejectShareChange {},
        ),
        &[who],
    )
}

fn claim(svm: &mut LiteSVM, who: &Keypair, agent: &Pubkey, index: u16) -> bool {
    send(
        svm,
        ix(
            mentora::accounts::ClaimExpert {
                expert: who.pubkey(),
                agent: *agent,
                contribution: contribution_pda(agent, index),
            },
            mentora::instruction::ClaimExpert {},
        ),
        &[who],
    )
}

fn transfer(svm: &mut LiteSVM, who: &Keypair, agent: &Pubkey, index: u16, to: Pubkey) -> bool {
    send(
        svm,
        ix(
            mentora::accounts::TransferShare {
                expert: who.pubkey(),
                contribution: contribution_pda(agent, index),
            },
            mentora::instruction::TransferShare { new_expert: to },
        ),
        &[who],
    )
}

fn claim_company(svm: &mut LiteSVM, who: &Keypair, agent: &Pubkey) -> bool {
    send(
        svm,
        ix(
            mentora::accounts::ClaimCompany { company: who.pubkey(), agent: *agent },
            mentora::instruction::ClaimCompany {},
        ),
        &[who],
    )
}

fn contribution(svm: &LiteSVM, agent: &Pubkey, index: u16) -> Contribution {
    read(svm, &contribution_pda(agent, index))
}

#[test]
fn flujo_completo_de_regalias() {
    let mut svm = setup();
    let company = Keypair::new();
    let expert = Keypair::new();
    let expert2 = Keypair::new();
    let heir = Keypair::new();
    let client = Keypair::new();
    let intruder = Keypair::new();
    for k in [&company, &expert, &expert2, &heir, &client, &intruder] {
        svm.airdrop(&k.pubkey(), 10 * SOL).unwrap();
    }
    let agent = agent_pda(&company.pubkey());

    // 1. La empresa publica el agente.
    assert!(register_agent(&mut svm, &company, "Cobranzas"));

    // 2. La empresa propone el aporte de la experta con 30 %. Aún no vale:
    //    falta la firma de ella, así que el uso siguiente es todo de la empresa.
    assert!(propose(&mut svm, &company, &agent, 0, expert.pubkey(), 3_000));
    assert!(!contribution(&svm, &agent, 0).accepted);
    assert!(pay_use(&mut svm, &client, &agent));
    assert_eq!(read::<Agent>(&svm, &agent).company_pending, PRICE);
    assert!(!claim(&mut svm, &expert, &agent, 0));

    // 3. Nadie puede aceptar en nombre de la experta: ni la empresa ni un tercero.
    assert!(!accept(&mut svm, &company, &agent, 0));
    assert!(!accept(&mut svm, &intruder, &agent, 0));

    // 4. La experta acepta con su firma y queda con el 30 %. No se acepta dos veces.
    assert!(accept(&mut svm, &expert, &agent, 0));
    let c = contribution(&svm, &agent, 0);
    assert!(c.accepted);
    assert_eq!(c.expert, expert.pubkey());
    assert_eq!(c.knowledge_hash, [7u8; 32]);
    assert_eq!(read::<Agent>(&svm, &agent).expert_bps_total, 3_000);
    assert!(!accept(&mut svm, &expert, &agent, 0));

    // 5. La empresa propone bajarle el porcentaje a 1 %. Proponer no cambia nada,
    //    y la empresa no puede aceptar su propia propuesta. Un tercero tampoco.
    assert!(propose_change(&mut svm, &company, &agent, 0, 100));
    assert_eq!(contribution(&svm, &agent, 0).bps, 3_000);
    assert!(!accept_change(&mut svm, &company, &agent, 0));
    assert!(!accept_change(&mut svm, &intruder, &agent, 0));
    assert_eq!(contribution(&svm, &agent, 0).bps, 3_000);

    // 6. Con la propuesta pendiente, los usos se siguen repartiendo 70 / 30.
    assert!(pay_use(&mut svm, &client, &agent));
    assert!(pay_use(&mut svm, &client, &agent));
    let a: Agent = read(&svm, &agent);
    assert_eq!(a.total_uses, 3);
    assert_eq!(a.total_revenue, 3 * PRICE);
    assert_eq!(a.company_pending, PRICE + 2 * 700_000);
    let r: Receipt = read(&svm, &receipt_pda(&agent, 2));
    assert_eq!(r.client, client.pubkey());
    assert_eq!(r.amount, PRICE);

    // 7. La experta rechaza la rebaja. Un tercero no puede rechazar ni proponer.
    assert!(!reject_change(&mut svm, &intruder, &agent, 0));
    assert!(reject_change(&mut svm, &expert, &agent, 0));
    assert_eq!(contribution(&svm, &agent, 0).proposed_bps, 0);
    assert!(!accept_change(&mut svm, &expert, &agent, 0));
    assert!(!propose_change(&mut svm, &intruder, &agent, 0, 100));

    // 8. La experta tampoco puede subírselo sola.
    assert!(propose_change(&mut svm, &expert, &agent, 0, 9_000));
    assert!(!accept_change(&mut svm, &expert, &agent, 0));
    assert_eq!(contribution(&svm, &agent, 0).bps, 3_000);

    // 9. La experta retira sus regalías: 2 usos * 30 % = 600.000 lamports.
    //    (La comisión de la transacción la paga otra cuenta para medir el monto exacto.)
    let claim_paid_by = |svm: &mut LiteSVM, payer: &Keypair, who: &Keypair, index: u16| {
        send(
            svm,
            ix(
                mentora::accounts::ClaimExpert {
                    expert: who.pubkey(),
                    agent,
                    contribution: contribution_pda(&agent, index),
                },
                mentora::instruction::ClaimExpert {},
            ),
            &[payer, who],
        )
    };
    let before = svm.get_balance(&expert.pubkey()).unwrap();
    assert!(claim_paid_by(&mut svm, &company, &expert, 0));
    assert_eq!(svm.get_balance(&expert.pubkey()).unwrap() - before, 600_000);
    let c = contribution(&svm, &agent, 0);
    assert_eq!(c.pending, 0);
    assert_eq!(c.total_earned, 600_000);
    // No se puede retirar dos veces.
    assert!(!claim(&mut svm, &expert, &agent, 0));

    // 10. Cuando una parte propone y la otra acepta, el porcentaje sí cambia (30 % -> 40 %).
    assert!(propose_change(&mut svm, &expert, &agent, 0, 4_000));
    assert!(accept_change(&mut svm, &company, &agent, 0));
    assert_eq!(contribution(&svm, &agent, 0).bps, 4_000);
    assert_eq!(read::<Agent>(&svm, &agent).expert_bps_total, 4_000);

    // 11. Se suma una segunda experta con 20 %: sale de la parte de la empresa.
    assert!(propose(&mut svm, &company, &agent, 1, expert2.pubkey(), 2_000));
    assert!(accept(&mut svm, &expert2, &agent, 1));
    let pending_before = read::<Agent>(&svm, &agent).company_pending;
    assert!(pay_use(&mut svm, &client, &agent));
    assert_eq!(read::<Agent>(&svm, &agent).company_pending - pending_before, 400_000);

    // 12. No se puede superar el 100 % entre expertos.
    assert!(propose_change(&mut svm, &company, &agent, 0, 9_000));
    assert!(!accept_change(&mut svm, &expert, &agent, 0));
    assert_eq!(contribution(&svm, &agent, 0).bps, 4_000);

    // 13. La experta cede su participación; la nueva dueña cobra y la anterior ya no.
    assert!(transfer(&mut svm, &expert, &agent, 0, heir.pubkey()));
    assert_eq!(contribution(&svm, &agent, 0).proposed_bps, 0);
    assert!(!claim(&mut svm, &expert, &agent, 0));
    let before = svm.get_balance(&heir.pubkey()).unwrap();
    assert!(claim_paid_by(&mut svm, &company, &heir, 0));
    assert_eq!(svm.get_balance(&heir.pubkey()).unwrap() - before, 400_000);

    // 14. La segunda experta cobra su 20 % del último uso.
    let before = svm.get_balance(&expert2.pubkey()).unwrap();
    assert!(claim_paid_by(&mut svm, &company, &expert2, 1));
    assert_eq!(svm.get_balance(&expert2.pubkey()).unwrap() - before, 200_000);

    // 15. La empresa retira lo suyo y la cuenta del agente conserva solo su depósito mínimo.
    let owed = read::<Agent>(&svm, &agent).company_pending;
    let before = svm.get_balance(&agent).unwrap();
    assert!(claim_company(&mut svm, &company, &agent));
    assert_eq!(before - svm.get_balance(&agent).unwrap(), owed);
    assert_eq!(read::<Agent>(&svm, &agent).company_pending, 0);
    let rent = svm.minimum_balance_for_rent_exemption(svm.get_account(&agent).unwrap().data.len());
    assert_eq!(svm.get_balance(&agent).unwrap(), rent);
}

#[test]
fn un_tercero_no_puede_cobrar_ni_ceder() {
    let mut svm = setup();
    let company = Keypair::new();
    let expert = Keypair::new();
    let intruder = Keypair::new();
    let client = Keypair::new();
    for k in [&company, &expert, &intruder, &client] {
        svm.airdrop(&k.pubkey(), 10 * SOL).unwrap();
    }
    let agent = agent_pda(&company.pubkey());

    assert!(register_agent(&mut svm, &company, "Soporte"));
    // Un tercero no puede proponer aportes en el agente de otra empresa.
    assert!(!send(
        &mut svm,
        ix(
            mentora::accounts::ProposeContribution {
                company: intruder.pubkey(),
                agent,
                contribution: contribution_pda(&agent, 0),
                system_program: system_program::ID,
            },
            mentora::instruction::ProposeContribution {
                expert: intruder.pubkey(),
                knowledge_hash: [1u8; 32],
                bps: 5_000,
            },
        ),
        &[&intruder],
    ));
    assert!(propose(&mut svm, &company, &agent, 0, expert.pubkey(), 5_000));
    assert!(accept(&mut svm, &expert, &agent, 0));
    assert!(pay_use(&mut svm, &client, &agent));

    // Un intruso no puede cobrar las regalías de la experta.
    assert!(!claim(&mut svm, &intruder, &agent, 0));
    // Ni quedarse con su participación.
    assert!(!transfer(&mut svm, &intruder, &agent, 0, intruder.pubkey()));
    // Ni retirar la parte de la empresa.
    assert!(!claim_company(&mut svm, &intruder, &agent));
    assert_eq!(contribution(&svm, &agent, 0).expert, expert.pubkey());
}
