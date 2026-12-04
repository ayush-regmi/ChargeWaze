import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import type { UnitSystem } from "@/lib/units";
import { formatConsumption } from "@/lib/vehicle-specs";
import type { VehicleDetail } from "@/lib/vehicles";

/** Read-only specs (api §3.4). `action` is the Edit button from SpecsEditor. */
export function SpecsPanel({
  specs,
  units,
  action,
}: {
  specs: VehicleDetail["specs"];
  units: UnitSystem;
  action?: ReactNode;
}) {
  const capacity = specs?.usable_capacity_kwh;
  // The value the planner uses: the user's own, else the catalog's (phase4_plan D14).
  const consumption =
    specs?.baseline_source === "vehicle"
      ? formatConsumption(specs.baseline_kwh_per_km, units)
      : specs?.baseline_source === "catalog"
        ? formatConsumption(specs.catalog_baseline_kwh_per_km, units)
        : null;
  // Where each value comes from (P7-F5, option A): consumption is tracked per
  // value by the API; capacity, connectors and curve are pre-filled from the
  // catalog at connect time and the API can't tell if they were edited since.
  const consumptionSource =
    specs?.baseline_source === "vehicle"
      ? ({ label: "Your value", tone: "brand" } as const)
      : specs?.baseline_source === "catalog"
        ? ({ label: "Catalog", tone: "outline" } as const)
        : null;
  const consumptionNote =
    specs?.baseline_source === "catalog" ? "Manufacturer catalog highway estimate" : null;
  const connectors = specs?.connectors ?? [];
  const curve = specs?.charging_curve ?? [];
  return (
    <div className="space-y-3 rounded-lg border border-border bg-background p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-medium">Specs</h2>
        {action}
      </div>
      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <dt className="text-xs font-medium text-muted-foreground">
            Usable battery capacity
          </dt>
          <dd className="mt-1 text-sm">{capacity != null ? `${capacity} kWh` : "Not set"}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-muted-foreground">
            Connectors
          </dt>
          <dd className="mt-1 text-sm">
            {connectors.length > 0 ? connectors.join(", ") : "Not set"}
          </dd>
        </div>
        <div>
          <dt className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            Consumption
            {consumptionSource ? (
              <Badge tone={consumptionSource.tone} data-testid="consumption-source">
                {consumptionSource.label}
              </Badge>
            ) : null}
          </dt>
          <dd className="mt-1 text-sm">
            {consumption ?? "Not set"}
            {consumptionNote ? (
              <span className="block text-xs text-muted-foreground">
                {consumptionNote}
              </span>
            ) : null}
          </dd>
        </div>
      </dl>
      <div>
        <h3 className="text-xs font-medium text-muted-foreground">
          Charging curve
        </h3>
        {curve.length > 0 ? (
          <table className="mt-2 text-sm">
            <thead>
              <tr className="text-left text-muted-foreground">
                <th className="pr-6 font-normal">Battery</th>
                <th className="font-normal">Max power</th>
              </tr>
            </thead>
            <tbody>
              {curve.map((p) => (
                <tr key={p.soc}>
                  <td className="pr-6">{Math.round(p.soc * 100)}%</td>
                  <td>{p.power_kw} kW</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="mt-1 text-sm">Not set</p>
        )}
      </div>
      {/* Only a car with a catalog entry had its specs pre-filled from the
          catalog at connect time; the response shows the entry through its
          consumption estimate, which every entry has. Other cars (e.g. the
          demo's Model Y, P7-F8) get a neutral line. */}
      {capacity != null || connectors.length > 0 || curve.length > 0 ? (
        <p data-testid="specs-source-note" className="text-xs text-muted-foreground">
          {specs?.catalog_baseline_kwh_per_km != null ? (
            <>
              Capacity, connectors and charging curve were pre-filled from the manufacturer
              catalog when you connected this car. Use Edit specs to set your own values.
            </>
          ) : (
            "These specs were set for this car. Use Edit specs to change them."
          )}
        </p>
      ) : null}
      {capacity == null ? (
        <p className="text-sm text-muted-foreground">
          Smartcar doesn&apos;t report battery capacity for this vehicle. Add it with
          Edit specs so trip planning can estimate range.
        </p>
      ) : null}
      {consumption == null ? (
        <p className="text-sm text-muted-foreground">
          There&apos;s no consumption estimate for this vehicle. Add one with Edit specs so trips
          can be planned.
        </p>
      ) : null}
    </div>
  );
}
