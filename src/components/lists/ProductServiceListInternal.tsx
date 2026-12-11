import * as React from "react";

import { Link } from "react-router-dom";

import { UseQueryResult } from "@tanstack/react-query";

import { Button } from "antd";

import {
    ListProductsByCompanyQuery,
    ListProductsByIdentityQuery,
    ListProductsQuery,
    Product,
} from "../../generated/graphql";
import { useAccumulatedDocs } from "../../hooks/useAccumulatedDocs";
import { useIdentityFilter } from "../../hooks/useIdentityFilter";
import { routes } from "../../routes";
import { AppList } from "../AppList";
import { EntityCardMeta } from "../cards/EntityCardMeta";
import { EntityCover } from "../cards/EntityCover";
import { AddToCartButtonGuard } from "../cart/AddToCartButtonGuard";
import { CartItemCount } from "../cart/CartItemCount";
import { useDislikeProductMutation, useLikeProductMutation } from "../hooks";
import { ListingSummary } from "../listings/ListingSummary";
import { formatRentPeriod } from "../listings/utils";
import { getSourceQualifiedEntityKey } from "../query/utils";
import { ListShareDetailButtons } from "../share/ListShareDetailButtons";
import { EntityDescription } from "../shared/EntityDescription";
import { getImage } from "../shared/image/utils";
import { formatUsdFromCents, isProductPurchasable, parseActionLink } from "../shared/product/utils";

import type { ListSectionProps } from "./types";

type ProductListQuery = ListProductsQuery | ListProductsByCompanyQuery | ListProductsByIdentityQuery;
type ProductListItem =
    | NonNullable<NonNullable<ListProductsQuery["Products"]>["docs"]>[number]
    | NonNullable<NonNullable<ListProductsByCompanyQuery["Products"]>["docs"]>[number];

type ProductListSourceQuery = {
    source: "query";
    query: UseQueryResult<ProductListQuery, unknown>;
    setPage: (page: number) => void;
    page: number;
};

type ProductListSourceStatic = {
    source: "static";
    products: ProductListItem[];
    setPage?: (page: number) => void;
    page?: number;
    hasNextPage: boolean;
    isLoading: boolean;
    refetch: () => void | Promise<unknown>;
};

type ProductServiceListInternalProps = ListSectionProps & {
    showOrderNowFallback?: boolean;
    hideIdentityFilter?: boolean;
    hideBuyNowButton?: boolean;
} & (ProductListSourceQuery | ProductListSourceStatic);

export const ProductServiceListInternal: React.FunctionComponent<ProductServiceListInternalProps> = (props) => {
    const likeMutation = useLikeProductMutation();
    const dislikeMutation = useDislikeProductMutation();
    const showOrderNowFallback = props.showOrderNowFallback ?? true;
    const isLoading = props.source === "query" ? props.query.isLoading : props.isLoading;
    const refetch = props.source === "query" ? props.query.refetch : props.refetch;
    const handleRefetch = () => {
        refetch();
    };
    const allItems = useAccumulatedDocs(
        props.source === "query" ? props.query.data?.Products?.docs || [] : props.products,
        props.page ?? 1,
    );
    const { items, hasMore, endMessage, filterNode } = useIdentityFilter({
        allItems,
        hasNextPage: Boolean(props.source === "query" ? props.query.data?.Products?.hasNextPage : props.hasNextPage),
        getIdentityIds: (product) => {
            const id = product.company?.identity?.id;
            return id ? [id] : [];
        },
        isLoading,
        isFetching: props.source === "query" ? props.query.isFetching : props.isLoading,
        page: props.page,
        setPage: props.setPage,
    });

    const filterValue = props.filters ?? (props.hideIdentityFilter ? undefined : filterNode);

    return (
        <AppList
            rowKey={getSourceQualifiedEntityKey}
            loadedCount={allItems.length}
            fetching={props.source === "query" ? props.query.isFetching : props.isLoading}
            hasMore={hasMore}
            items={items}
            next={() => props.setPage?.((props.page ?? 1) + 1)}
            refetch={handleRefetch}
            loading={isLoading}
            title={props.title || "Products / Services"}
            titleHidden={props.titleHidden}
            emptyText={props.emptyText}
            filters={filterValue}
            endMessage={props.endMessage ?? endMessage}
            likeActions={{
                likeMutation,
                dislikeMutation,
            }}
            layout="grid"
            itemLink={(product) => routes.productsServices.detail.getLink(product as Product)}
            renderItem={{
                cover: (product) => (
                    <EntityCover
                        to={routes.productsServices.detail.getLink(product as Product)}
                        src={getImage(product, "medium")}
                        fallbackSrc={getImage(product.company)}
                        name={product.name || "Product"}
                    />
                ),
                title: (product) => (
                    <Link to={routes.productsServices.detail.getLink(product as Product)}>{product.name}</Link>
                ),
                description: (product) => <EntityDescription description={product.description} />,
                meta: (product) => (
                    <>
                        <EntityCardMeta
                            price={product.priceInUSDEnabled ? formatUsdFromCents(product.priceInUSD) : null}
                            priceSuffix={formatRentPeriod(product)}
                            identity={product.company?.identity}
                            serverURL={product.serverURL}
                        />
                        <ListingSummary listing={product} />
                        <CartItemCount productId={product.id} serverURL={product.serverURL!} />
                    </>
                ),
                body: (product) => {
                    const orderNowLink = parseActionLink(product.url);

                    if (isProductPurchasable(product)) {
                        return (
                            <AddToCartButtonGuard
                                productId={product.id}
                                serverURL={product.serverURL!}
                                block
                                hideBuyNowButton={props.hideBuyNowButton}
                                maxAvailable={product.inventory}
                                parameters={product.parameters}
                            />
                        );
                    }

                    return showOrderNowFallback && orderNowLink ? (
                        <Button type="primary" href={orderNowLink} block>
                            Order Now!
                        </Button>
                    ) : null;
                },
                actions: (product) => (
                    <ListShareDetailButtons
                        detailPath={routes.productsServices.detail.getLink(product as Product)}
                        title={product.name}
                        text={`Check out ${product.name} on NSwap.`}
                        subscriptionTarget={{
                            collection: "products",
                            targetID: product.id,
                            serverURL: product.serverURL,
                            isSubscribed: product.isSubscribed,
                        }}
                    />
                ),
            }}
        />
    );
};
