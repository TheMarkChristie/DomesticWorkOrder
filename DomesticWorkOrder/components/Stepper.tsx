import * as React from "react";
import { makeStyles, mergeClasses, shorthands, tokens } from "@fluentui/react-components";

export interface StepperProps {
    steps: string[]; // labels, 1-based order
    current: number; // 1-based current step
    completed: number; // number of steps fully completed (shown with a tick)
    maxReached: number; // highest step the user may navigate back to
    onStepClick?: (step: number) => void;
}

const useStyles = makeStyles({
    root: { display: "flex", alignItems: "flex-start", width: "100%" },
    step: {
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        flexGrow: 1,
        flexBasis: 0,
        position: "relative",
        ...shorthands.gap(tokens.spacingVerticalXS),
    },
    connector: {
        position: "absolute",
        top: "15px",
        left: "calc(50% + 18px)",
        right: "calc(-50% + 18px)",
        height: "2px",
        backgroundColor: tokens.colorNeutralStroke2,
        zIndex: 0,
    },
    connectorDone: { backgroundColor: "#0F7B3F" },
    circle: {
        width: "32px",
        height: "32px",
        ...shorthands.borderRadius("50%"),
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontWeight: tokens.fontWeightSemibold,
        fontSize: tokens.fontSizeBase300,
        backgroundColor: tokens.colorNeutralBackground4,
        color: tokens.colorNeutralForeground3,
        ...shorthands.border("2px", "solid", tokens.colorNeutralStroke2),
        zIndex: 1,
    },
    current: { backgroundColor: "#1F5FB0", color: "#FFFFFF", ...shorthands.borderColor("#1F5FB0") },
    done: { backgroundColor: "#0F7B3F", color: "#FFFFFF", ...shorthands.borderColor("#0F7B3F") },
    clickable: { cursor: "pointer" },
    label: { fontSize: tokens.fontSizeBase200, textAlign: "center", color: tokens.colorNeutralForeground3 },
    labelActive: { color: tokens.colorNeutralForeground1, fontWeight: tokens.fontWeightSemibold },
});

export const Stepper: React.FC<StepperProps> = ({ steps, current, completed, maxReached, onStepClick }) => {
    const styles = useStyles();
    return (
        <div className={styles.root}>
            {steps.map((label, i) => {
                const n = i + 1;
                const done = n <= completed;
                const isCurrent = n === current;
                const clickable = !!onStepClick && n <= maxReached && n !== current;
                return (
                    <div key={label} className={styles.step}>
                        {i < steps.length - 1 && (
                            <span className={mergeClasses(styles.connector, done && styles.connectorDone)} />
                        )}
                        <div
                            className={mergeClasses(
                                styles.circle,
                                isCurrent && styles.current,
                                done && styles.done,
                                clickable && styles.clickable
                            )}
                            role={clickable ? "button" : undefined}
                            tabIndex={clickable ? 0 : undefined}
                            onClick={clickable ? () => onStepClick?.(n) : undefined}
                            onKeyDown={
                                clickable
                                    ? (e) => {
                                          if (e.key === "Enter" || e.key === " ") {
                                              e.preventDefault();
                                              onStepClick?.(n);
                                          }
                                      }
                                    : undefined
                            }
                        >
                            {done ? "✓" : n}
                        </div>
                        <span className={mergeClasses(styles.label, (isCurrent || done) && styles.labelActive)}>
                            {label}
                        </span>
                    </div>
                );
            })}
        </div>
    );
};
