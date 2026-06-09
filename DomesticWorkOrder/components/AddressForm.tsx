import * as React from "react";
import { Button, Field, Input, makeStyles, tokens } from "@fluentui/react-components";
import { Address } from "../schema";

const useStyles = makeStyles({
    grid: {
        display: "grid",
        gridTemplateColumns: "1fr 1fr",
        columnGap: tokens.spacingHorizontalM,
        rowGap: tokens.spacingVerticalS,
    },
    full: { gridColumn: "1 / span 2" },
    actions: {
        display: "flex",
        gap: tokens.spacingHorizontalS,
        marginTop: tokens.spacingVerticalM,
    },
});

export interface AddressFormProps {
    value: Address;
    disabled?: boolean;
    confirmLabel: string;
    onChange: (addr: Address) => void;
    onConfirm: () => void;
}

export const AddressForm: React.FC<AddressFormProps> = (props) => {
    const styles = useStyles();
    const { value, onChange } = props;
    const set = (patch: Partial<Address>) => onChange({ ...value, ...patch });
    const canConfirm = !!value.line1?.trim() && !!value.postalCode?.trim();

    return (
        <div>
            <div className={styles.grid}>
                <Field className={styles.full} label="Address line 1" required>
                    <Input value={value.line1 ?? ""} disabled={props.disabled} onChange={(_, d) => set({ line1: d.value })} />
                </Field>
                <Field className={styles.full} label="Address line 2">
                    <Input value={value.line2 ?? ""} disabled={props.disabled} onChange={(_, d) => set({ line2: d.value })} />
                </Field>
                <Field label="City / Town">
                    <Input value={value.city ?? ""} disabled={props.disabled} onChange={(_, d) => set({ city: d.value })} />
                </Field>
                <Field label="County">
                    <Input value={value.county ?? ""} disabled={props.disabled} onChange={(_, d) => set({ county: d.value })} />
                </Field>
                <Field label="Postcode" required>
                    <Input value={value.postalCode ?? ""} disabled={props.disabled} onChange={(_, d) => set({ postalCode: d.value })} />
                </Field>
                <Field label="Country">
                    <Input value={value.country ?? ""} disabled={props.disabled} onChange={(_, d) => set({ country: d.value })} />
                </Field>
            </div>
            <div className={styles.actions}>
                <Button appearance="primary" disabled={!!props.disabled || !canConfirm} onClick={props.onConfirm}>
                    {props.confirmLabel}
                </Button>
            </div>
        </div>
    );
};
