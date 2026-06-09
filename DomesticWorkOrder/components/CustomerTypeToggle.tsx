import * as React from "react";
import { makeStyles, mergeClasses, shorthands, tokens, Text } from "@fluentui/react-components";
import { CustomerType } from "../schema";

const useStyles = makeStyles({
    group: {
        display: "flex",
        gap: tokens.spacingHorizontalM,
    },
    card: {
        flex: "1 1 0",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: tokens.spacingVerticalS,
        minHeight: "108px",
        ...shorthands.padding(tokens.spacingVerticalM),
        ...shorthands.borderRadius(tokens.borderRadiusLarge),
        ...shorthands.border("1px", "solid", tokens.colorNeutralStroke1),
        backgroundColor: tokens.colorNeutralBackground1,
        color: tokens.colorNeutralForeground2,
        cursor: "pointer",
        transitionProperty: "background-color, color, border-color, box-shadow, transform",
        transitionDuration: tokens.durationNormal,
        ":hover": {
            backgroundColor: tokens.colorNeutralBackground1Hover,
            ...shorthands.borderColor(tokens.colorNeutralStroke1Hover),
        },
        ":active": { transform: "scale(0.99)" },
    },
    icon: { width: "40px", height: "40px", display: "block" },
    label: { fontWeight: tokens.fontWeightSemibold },
    domesticSelected: {
        backgroundColor: "#0F7B3F",
        ...shorthands.borderColor("#0F7B3F"),
        color: "#FFFFFF",
        boxShadow: tokens.shadow8,
        ":hover": { backgroundColor: "#0C6834", ...shorthands.borderColor("#0C6834") },
    },
    commercialSelected: {
        backgroundColor: "#1F5FB0",
        ...shorthands.borderColor("#1F5FB0"),
        color: "#FFFFFF",
        boxShadow: tokens.shadow8,
        ":hover": { backgroundColor: "#1A5096", ...shorthands.borderColor("#1A5096") },
    },
    disabled: {
        cursor: "not-allowed",
        opacity: 0.5,
        ":hover": { backgroundColor: tokens.colorNeutralBackground1, ...shorthands.borderColor(tokens.colorNeutralStroke1) },
    },
});

const HouseIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 2.6 1.8 11.3a1 1 0 0 0 .65 1.76H4V21a1 1 0 0 0 1 1h4.5v-5.5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1V22H19a1 1 0 0 0 1-1v-7.94h1.55a1 1 0 0 0 .65-1.76L12 2.6Z" />
    </svg>
);

const BuildingIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M3 21V5a1 1 0 0 1 .76-.97l8-2A1 1 0 0 1 13 3v3h7a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H3Zm4-5H5v2h2v-2Zm0-4H5v2h2v-2Zm0-4H5v2h2V8Zm4 8H9v2h2v-2Zm0-4H9v2h2v-2Zm0-4H9v2h2V8Zm0-4H9v2h2V4Zm6 12h-2v2h2v-2Zm0-4h-2v2h2v-2Zm0-4h-2v2h2V8Z" />
    </svg>
);

export interface CustomerTypeToggleProps {
    value: number | null;
    disabled?: boolean;
    onChange: (value: number) => void;
}

export const CustomerTypeToggle: React.FC<CustomerTypeToggleProps> = (props) => {
    const styles = useStyles();
    const { value, disabled } = props;

    const renderCard = (
        type: number,
        label: string,
        Icon: React.FC<{ className?: string }>,
        selectedClass: string
    ) => {
        const selected = value === type;
        const className = mergeClasses(
            styles.card,
            selected && selectedClass,
            disabled && styles.disabled
        );
        return (
            <div
                role="radio"
                aria-checked={selected ? "true" : "false"}
                aria-label={label}
                tabIndex={disabled ? -1 : 0}
                className={className}
                onClick={() => !disabled && props.onChange(type)}
                onKeyDown={(e) => {
                    if (!disabled && (e.key === "Enter" || e.key === " ")) {
                        e.preventDefault();
                        props.onChange(type);
                    }
                }}
            >
                <Icon className={styles.icon} />
                <Text className={styles.label}>{label}</Text>
            </div>
        );
    };

    return (
        <div role="radiogroup" aria-label="Customer type" className={styles.group}>
            {renderCard(CustomerType.Domestic, "Domestic", HouseIcon, styles.domesticSelected)}
            {renderCard(CustomerType.Commercial, "Commercial", BuildingIcon, styles.commercialSelected)}
        </div>
    );
};
