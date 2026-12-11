import * as React from "react";

import { GeoapifyContext, GeoapifyGeocoderAutocomplete } from "@geoapify/react-geocoder-autocomplete";

import { theme } from "antd";

import "@geoapify/geocoder-autocomplete/styles/minimal.css";
import { createGeoapifyStyles } from "../order/GeoapifyAddressFormItem/utils";

import { GEOAPIFY_API_KEY } from "./constants";
import type { GeoapifyPlaceFeature, PlaceSelection } from "./types";
import { toPlaceSelection } from "./utils";

type PlaceAutocompleteProps = {
    placeholder: string;
    value: string;
    onSelect: (place: PlaceSelection) => void;
};

/** Address and place suggestions with their map position; renders only where a Geoapify key is configured. */
export const PlaceAutocomplete: React.FunctionComponent<PlaceAutocompleteProps> = (props) => {
    const { token } = theme.useToken();
    const handleSelect = (feature: GeoapifyPlaceFeature) => {
        const place = toPlaceSelection(feature);
        if (place) {
            props.onSelect(place);
        }
    };

    return (
        <div className="Order__geoapifyInput Listing__placeInput" style={createGeoapifyStyles(token)}>
            <GeoapifyContext apiKey={GEOAPIFY_API_KEY}>
                <GeoapifyGeocoderAutocomplete
                    placeholder={props.placeholder}
                    lang="en"
                    limit={8}
                    value={props.value}
                    placeSelect={handleSelect}
                />
            </GeoapifyContext>
        </div>
    );
};
