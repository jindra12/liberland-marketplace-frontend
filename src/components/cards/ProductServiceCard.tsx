import * as React from "react";

import { ListProductsQuery, Product } from "../../generated/graphql";
import { routes } from "../../routes";
import { CartItemCount } from "../cart/CartItemCount";
import { useDislikeProductMutation, useLikeProductMutation } from "../hooks";
import { ListingSummary } from "../listings/ListingSummary";
import { formatRentPeriod } from "../listings/utils";
import { EntityDescription } from "../shared/EntityDescription";
import { getImage } from "../shared/image/utils";
import { formatUsdFromCents } from "../shared/product/utils";

import { EntityCardMeta } from "./EntityCardMeta";
import { EntityCover } from "./EntityCover";
import { ProductCarousel } from "./ProductCarousel";
import { SplashCardItem } from "./SplashCardItem";
import { SplashShareDetailActionRow } from "./SplashShareDetailActionRow";

type ProductItem = NonNullable<NonNullable<ListProductsQuery["Products"]>["docs"]>[number];
type ProductServiceCardProps = {
    items: ProductItem[];
    loading?: boolean;
};

export const ProductServiceCard: React.FunctionComponent<ProductServiceCardProps> = (props) => {
    const likeMutation = useLikeProductMutation();
    const dislikeMutation = useDislikeProductMutation();

    return (
        <ProductCarousel
            className="SplashEntityCard--products"
            items={props.items}
            loading={props.loading}
            renderItem={(product) => {
                const name = product.name || "Product";
                const detailPath = routes.productsServices.detail.getLink(product as Product);

                return (
                    <SplashCardItem
                        id={product.id}
                        detailPath={detailPath}
                        title={name}
                        cover={
                            <EntityCover
                                to={detailPath}
                                src={getImage(product, "medium")}
                                fallbackSrc={getImage(product.company)}
                                name={name}
                            />
                        }
                        meta={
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
                        }
                        liked={product.hasLiked}
                        likeCount={product.likeCount}
                        serverURL={product.serverURL}
                        likeActions={{ likeMutation, dislikeMutation }}
                        actions={
                            <SplashShareDetailActionRow
                                detailPath={detailPath}
                                title={name}
                                text={`Check out ${product.name} on NSwap.`}
                            />
                        }
                    >
                        <EntityDescription description={product.description} />
                    </SplashCardItem>
                );
            }}
        />
    );
};
