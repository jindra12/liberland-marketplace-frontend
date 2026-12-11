import * as React from "react";

export interface AutoStartProps {
    onStart: () => void;
}

/** Finishes, once, what the owner started before signing in: publishing or claiming. */
export const AutoStart: React.FunctionComponent<AutoStartProps> = (props) => {
    const started = React.useRef(false);
    React.useEffect(() => {
        if (!started.current) {
            started.current = true;
            props.onStart();
        }
    }, [props]);
    return null;
};
