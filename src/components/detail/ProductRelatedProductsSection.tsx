import * as React from "react";

import { Divider, Typography } from "antd";

import type { ListProductsByCompanyQuery, ProductByIdQuery } from "../../generated/graphql";
import { ProductServiceCard } from "../cards/ProductServiceCard";
import { useListProductsByCompanyQuery } from "../hooks";
import { activeListingWhere, currentMinute } from "../listings/utils";

import { combineUniqueById } from "./utils";

type ProductCardItem = NonNullable<NonNullable<ListProductsByCompanyQuery["Products"]>["docs"]>[number];
type ProductDetailItem = NonNullable<ProductByIdQuery["Product"]>;

type ProductRelatedProductsSectionProps = {
    product: ProductDetailItem;
};

export const ProductRelatedProductsSection: React.FunctionComponent<ProductRelatedProductsSectionProps> = (props) => {
    const relatedProducts = (props.product.relatedProducts || []) as ProductCardItem[];
    const companyProductsQuery = useListProductsByCompanyQuery(
        {
            companyId: props.product.company?.id || "",
            url: props.product.serverURL || props.product.company?.serverURL,
            page: 1,
            limit: 10,
            sort: "-contentRankScore",
            where: activeListingWhere(currentMinute()),
        },
        {
            enabled: Boolean(props.product.company?.id) && relatedProducts.length < 5,
        },
    );
    const fallbackProducts = (companyProductsQuery.data?.Products?.docs || []) as ProductCardItem[];
    const items = combineUniqueById(relatedProducts, fallbackProducts, 5, props.product);

    if (items.length === 0) {
        return null;
    }

    return (
        <>
            <Divider />
            <Typography.Title level={4}>Related products</Typography.Title>
            <ProductServiceCard items={items} loading={companyProductsQuery.isLoading && relatedProducts.length < 5} />
        </>
    );
};
