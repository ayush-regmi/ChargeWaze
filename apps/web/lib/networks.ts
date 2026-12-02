/**
 * Every charging network the station provider (AFDC) accepts in its
 * `ev_network` filter, as `value` (what the API sends to AFDC and what AFDC
 * returns on each station) and `label` (AFDC's own display name).
 *
 * The Network filter lists all of them, so it isn't limited to the networks
 * of the stations already on screen. Source: the `ev_network` option table at
 * https://developer.nlr.gov/docs/transportation/alt-fuel-stations-v1/all/
 * (checked 2026-12-02). A network AFDC adds later still shows up in the filter
 * once a result or a saved preference contains it, under its raw value.
 */
export const STATION_NETWORKS: readonly { value: string; label: string }[] = [
  { value: "7CHARGE", label: "7Charge" },
  { value: "ABM", label: "ABM" },
  { value: "AMPED_UP", label: "AmpedUp! Networks" },
  { value: "AMPUP", label: "AmpUp" },
  { value: "APPLEGREEN", label: "applegreen electric" },
  { value: "AUTEL", label: "Autel" },
  { value: "BCHYDRO", label: "BC Hydro" },
  { value: "Blink Network", label: "Blink" },
  { value: "BP_PULSE", label: "bp pulse" },
  { value: "CHAEVI", label: "Chaevi" },
  { value: "CHARGELAB", label: "ChargeLab" },
  { value: "CHARGENET", label: "ChargeNet" },
  { value: "ChargePoint Network", label: "ChargePoint" },
  { value: "CHARGESMART_EV", label: "ChargeSmart EV" },
  { value: "CHARGEUP", label: "ChargeUP" },
  { value: "CHARGIE", label: "Chargie" },
  { value: "CIRCLE_K", label: "CircleK Charge" },
  { value: "COUCHE_TARD", label: "CircleK/Couche-Tard Recharge" },
  { value: "Circuit électrique", label: "Circuit électrique" },
  { value: "CORAL_EV", label: "Coral EV" },
  { value: "DIRT_ROAD", label: "DirtRoad" },
  { value: "eCharge Network", label: "eCharge Network" },
  { value: "ELECTRIC_ERA", label: "Electric Era" },
  { value: "Electrify America", label: "Electrify America" },
  { value: "Electrify Canada", label: "Electrify Canada" },
  { value: "ENERTECH", label: "Enertech" },
  { value: "ENVIROSPARK", label: "EnviroSpark" },
  { value: "EPIC_CHARGING", label: "Epic Charging" },
  { value: "EVBOLT", label: "EVBOLT" },
  { value: "EVCHRON", label: "EVchron" },
  { value: "EV Connect", label: "EV Connect" },
  { value: "EVCS", label: "EVCS" },
  { value: "EVGATEWAY", label: "EvGateway" },
  { value: "eVgo Network", label: "EVgo" },
  { value: "EVIUM", label: "EVIUM Charging" },
  { value: "EVMATCH", label: "EVmatch" },
  { value: "EVOKE", label: "EVoke Systems" },
  { value: "EVOLV_CHARGING", label: "EVOLV Charging" },
  { value: "EVPASSPORT", label: "EVPassport" },
  { value: "EVPOWER", label: "eVPower" },
  { value: "EVRANGE", label: "EV Range" },
  { value: "EVSTART", label: "EV Start" },
  { value: "EVXY", label: "EVXY" },
  { value: "EZVOLTZ", label: "ezVOLTz" },
  { value: "FILGO", label: "Filgo" },
  { value: "FLASH", label: "FLASH" },
  { value: "FLIPTURN", label: "Flipturn" },
  { value: "FLITWAY", label: "Flitway" },
  { value: "FLO", label: "FLO" },
  { value: "FORD_CHARGE", label: "Ford Charge" },
  { value: "FPLEV", label: "FPL EVolution" },
  { value: "FCN", label: "Francis Energy" },
  { value: "GO_TO_U", label: "GO TO-U" },
  { value: "GRAVITI_ENERGY", label: "Graviti Energy" },
  { value: "GRAVITY_CHARGING_CENTER", label: "Gravity Charging Center" },
  { value: "GREEN_BRIDGE", label: "Green Bridge EV Charging" },
  { value: "HONEY_BADGER", label: "HoneyBadger Charging" },
  { value: "Hwisel", label: "Hwisel" },
  { value: "HYPERFUEL", label: "Hyperfuel" },
  { value: "IN_CHARGE", label: "InCharge" },
  { value: "INTERTIE", label: "Intertie" },
  { value: "IONNA", label: "IONNA" },
  { value: "ITSELECTRIC", label: "itselectric" },
  { value: "IVY", label: "Ivy" },
  { value: "JOJO_SUPERFAST", label: "Jojo Superfast" },
  { value: "JULE", label: "Jule" },
  { value: "KWEV", label: "KWEV" },
  { value: "KWIK_CHARGE", label: "Kwik Charge by Kwik Trip" },
  { value: "LAKELAND_EV", label: "Lakeland EV CHARGING" },
  { value: "LOOP", label: "Loop" },
  { value: "MARCHE_EXPRESS", label: "Marché Express Recharge Rapide" },
  { value: "MATCHA", label: "Matcha Electric" },
  { value: "MERCEDES_BENZ", label: "Mercedes-Benz High-Power Charging" },
  { value: "NAYAX_ENERGY", label: "Nayax Energy" },
  { value: "Non-Networked", label: "Non-Networked" },
  { value: "NOODOE", label: "Noodoe" },
  { value: "OBE_POWER", label: "OBE Power" },
  { value: "OMNI_POTENTIAL", label: "OmniPotential Energy Partners" },
  { value: "ONPOINT_EV_SOLUTIONS", label: "OnPoint EV Solutions" },
  { value: "ON_THE_RUN_EV", label: "On the Run EV" },
  { value: "OpConnect", label: "OpConnect" },
  { value: "PISOEV_CHARGING", label: "PISOEV Charging" },
  { value: "PLUGEV", label: "PlugEV" },
  { value: "POWERCHARGE", label: "PowerCharge" },
  { value: "POWERFLEX", label: "PowerFlex" },
  { value: "POWERPORT_EVC", label: "PowerPort EVC" },
  { value: "POWERPUMP", label: "PowerPump" },
  { value: "POWERUP", label: "PowerUp" },
  { value: "QUICKCHARGE", label: "QuickCharge" },
  { value: "RACETRAC", label: "RaceTrac" },
  { value: "RED_E", label: "Red E Charge" },
  { value: "REVEL", label: "Revel" },
  { value: "REVITALIZE", label: "Revitalize Charging Solutions" },
  { value: "RIVIAN_ADVENTURE", label: "Rivian Adventure Network" },
  { value: "RIVIAN_WAYPOINTS", label: "Rivian Waypoints" },
  { value: "ROVE", label: "Rove" },
  { value: "SHELL_RECHARGE", label: "Shell Recharge" },
  { value: "STAY_N_CHARGE", label: "Stay-N-Charge" },
  { value: "Sun Country Highway", label: "Sun Country Highway" },
  { value: "SURECHARGE", label: "SureCharge" },
  { value: "SWTCH", label: "SWTCH Energy" },
  { value: "SYNERGEV", label: "synergEV" },
  { value: "Tesla Destination", label: "Tesla Destination" },
  { value: "Tesla", label: "Tesla Supercharger" },
  { value: "TURNONGREEN", label: "TurnOnGreen" },
  { value: "UNIVERSAL", label: "Universal EV Chargers" },
  { value: "US_SUPERCHARGE", label: "US Supercharge" },
  { value: "VIALYNK", label: "ViaLynk" },
  { value: "WALMART", label: "Walmart" },
  { value: "WATT_EV", label: "WattEV" },
  { value: "WAVE", label: "WAVE" },
  { value: "WEVO", label: "Wevo Energy" },
  { value: "XEAL", label: "Xeal EV Charging" },
  { value: "ZEFNET", label: "ZEF Network" },
];

const LABELS = new Map(STATION_NETWORKS.map((n) => [n.value, n.label]));

/** AFDC's display name for a network value; unknown values are shown as-is. */
export function networkLabel(value: string): string {
  return LABELS.get(value) ?? value;
}

/**
 * The Network filter's options: every known network plus any extra values
 * (the current selection, saved preferences, networks seen in results), one
 * entry per value, sorted by label.
 */
export function networkFilterOptions(
  extra: readonly string[],
): { value: string; label: string }[] {
  const values = new Set([...STATION_NETWORKS.map((n) => n.value), ...extra.filter(Boolean)]);
  return [...values]
    .map((value) => ({ value, label: networkLabel(value) }))
    .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: "base" }));
}
