import * as React from "react";
import { IInputs, IOutputs } from "./generated/ManifestTypes";
import { DataService } from "./dataService";
import { DomesticWorkOrderPanel, Patch, PanelValues } from "./components/DomesticWorkOrderPanel";
import { LookupValue } from "./schema";
import { Theme } from "@fluentui/react-components";

type CfLookup = ComponentFramework.LookupValue;

export class DomesticWorkOrder implements ComponentFramework.ReactControl<IInputs, IOutputs> {
    private notifyOutputChanged: () => void;
    private data: DataService;
    private initialized = false;

    private customerType: number | null = null;
    private values: PanelValues = {
        domesticContact: null,
        serviceAccount: null,
        billingAccount: null,
        functionalLocation: null,
    };

    public init(
        context: ComponentFramework.Context<IInputs>,
        notifyOutputChanged: () => void
    ): void {
        this.notifyOutputChanged = notifyOutputChanged;
        this.data = new DataService(context.webAPI);
    }

    private static toLookup(raw: CfLookup[] | null | undefined): LookupValue | null {
        if (!raw || raw.length === 0) return null;
        const r = raw[0];
        return { id: r.id, name: r.name ?? "", entityType: r.entityType };
    }

    private static toCf(value: LookupValue | null): CfLookup[] {
        return value ? [{ id: value.id, name: value.name, entityType: value.entityType }] : [];
    }

    public updateView(context: ComponentFramework.Context<IInputs>): React.ReactElement {
        if (!this.initialized) {
            this.customerType = context.parameters.customerType.raw ?? null;
            this.values = {
                domesticContact: DomesticWorkOrder.toLookup(context.parameters.domesticContact.raw),
                serviceAccount: DomesticWorkOrder.toLookup(context.parameters.serviceAccount.raw),
                billingAccount: DomesticWorkOrder.toLookup(context.parameters.billingAccount.raw),
                functionalLocation: DomesticWorkOrder.toLookup(context.parameters.functionalLocation.raw),
            };
            this.initialized = true;
        }

        const onPatch = (patch: Patch) => {
            if (Object.prototype.hasOwnProperty.call(patch, "customerType")) {
                this.customerType = patch.customerType ?? null;
            }
            this.values = {
                domesticContact:
                    patch.domesticContact !== undefined ? patch.domesticContact : this.values.domesticContact,
                serviceAccount: patch.serviceAccount !== undefined ? patch.serviceAccount : this.values.serviceAccount,
                billingAccount: patch.billingAccount !== undefined ? patch.billingAccount : this.values.billingAccount,
                functionalLocation:
                    patch.functionalLocation !== undefined ? patch.functionalLocation : this.values.functionalLocation,
            };
            this.notifyOutputChanged();
        };

        // Optional: pick up the host's Fluent theme when the platform provides it.
        const theme = (context as unknown as { fluentDesignLanguage?: { tokenTheme?: Theme } }).fluentDesignLanguage
            ?.tokenTheme;

        return React.createElement(DomesticWorkOrderPanel, {
            data: this.data,
            customerType: this.customerType,
            values: this.values,
            disabled: context.mode.isControlDisabled,
            theme,
            onPatch,
        });
    }

    public getOutputs(): IOutputs {
        return {
            customerType: this.customerType ?? undefined,
            domesticContact: DomesticWorkOrder.toCf(this.values.domesticContact),
            serviceAccount: DomesticWorkOrder.toCf(this.values.serviceAccount),
            billingAccount: DomesticWorkOrder.toCf(this.values.billingAccount),
            functionalLocation: DomesticWorkOrder.toCf(this.values.functionalLocation),
        };
    }

    public destroy(): void {
        // no-op
    }
}
