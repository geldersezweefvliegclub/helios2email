import { TransactieAuditRecord } from '../../helios/services/audit.service';

/** Een DDWV factuur: alle transacties van een lid met hetzelfde factuurnummer (EXT_REF). */
export interface DdwvFactuur {
  lidId: number;
  factuurnummer: string;
  vliegdag: string;        // yyyy-MM-dd, leeg als de transactie geen vliegdag heeft
  bedrag: number;
  factuurUrl?: string;     // BETAAL_URL: link naar de factuur in e-Boekhouden, gezet door helios-sync
}

/**
 * De facturen uit de audit trail van oper_transacties: transacties waarbij het factuurnummer (EXT_REF) gezet is.
 * Een latere wijziging van een transactie die al een factuurnummer had telt niet mee, en een transactie telt maar één
 * keer. Een datum staat in de audit als ISO tijdstip en een bedrag als tekst.
 */
export function facturenUitAudit(records: TransactieAuditRecord[]): DdwvFactuur[] {
  const facturen = new Map<string, DdwvFactuur>();
  const gezien = new Set<number>();

  for (const { VOOR, RESULTAAT } of records) {
    if (!VOOR || VOOR.EXT_REF || !RESULTAAT?.EXT_REF || !RESULTAAT.ID || !RESULTAAT.LID_ID || gezien.has(RESULTAAT.ID)) {
      continue;
    }
    gezien.add(RESULTAAT.ID);

    const sleutel = `${RESULTAAT.LID_ID} ${RESULTAAT.EXT_REF}`;
    const factuur = facturen.get(sleutel) ?? {
      lidId: RESULTAAT.LID_ID,
      factuurnummer: RESULTAAT.EXT_REF,
      vliegdag: RESULTAAT.VLIEGDAG?.substring(0, 10) ?? '',
      bedrag: 0
    };
    factuur.bedrag += Number(RESULTAAT.BEDRAG ?? 0);
    factuur.factuurUrl ??= RESULTAAT.BETAAL_URL || undefined;
    facturen.set(sleutel, factuur);
  }
  return [...facturen.values()].sort((a, b) => a.factuurnummer.localeCompare(b.factuurnummer));
}

/** Nederlandse notatie van een bedrag, bijv. "€ 12,50". */
export function formatBedrag(bedrag: number): string {
  return `€ ${bedrag.toFixed(2).replace('.', ',')}`;
}
