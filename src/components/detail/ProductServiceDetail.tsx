import * as React from "react";

import { useParams } from "react-router-dom";

import { EditOutlined, ShoppingOutlined } from "@ant-design/icons";
import { Avatar, Button, Descriptions, Divider, Flex, Grid, Tag, Typography } from "antd";

import { Comment_ReplyPostRelationshipInputRelationTo, Company, Product, Product_ListingType } from "../../generated/graphql";
import { decodeServerUrlSegment, routes } from "../../routes";
import { AddToCartButtonGuard } from "../cart/AddToCartButtonGuard";
import { CartItemCount } from "../cart/CartItemCount";
import { EntityCommentsSection } from "../comments/EntityCommentsSection";
import { useCompanyByIdQuery, useProductByIdQuery } from "../hooks";
import { ListingSummary } from "../listings/ListingSummary";
import { bookingLinkLabel } from "../listings/utils";
import { formatRentPeriod } from "../listings/utils";
import { Loader } from "../Loader";
import { RouteButton } from "../RouteButton";
import { EntityDescription } from "../shared/EntityDescription";
import { EntityGallery } from "../shared/EntityGallery";
import { getImage } from "../shared/image/utils";
import { formatUsdFromCents, isProductPurchasable, parseActionLink } from "../shared/product/utils";
import { ProductDetailsSummary } from "../shared/ProductDetailsSummary";

import { CommonDetail } from "./CommonDetail";
import { IdentityGroups } from "./IdentityGroups";
import { ProductRelatedProductsSection } from "./ProductRelatedProductsSection";
import { useIsOwnedByServerUser } from "./useIsOwnedByServerUser";

const ProductServiceDetail: React.FunctionComponent = () => {
    const { id, serverUrl } = useParams<{ id: string; serverUrl: string }>();
    const routeServerURL = decodeServerUrlSegment(serverUrl ?? "");
    const { md } = Grid.useBreakpoint();
    const query = useProductByIdQuery({ id: id!, url: routeServerURL });
    const companyId = query.data?.Product?.company?.id;
    const companyQuery = useCompanyByIdQuery(
        { id: companyId || "", url: routeServerURL },
        { enabled: Boolean(companyId) },
    );
    const isOwner = useIsOwnedByServerUser({
        ownerUserId: query.data?.Product?.company?.createdBy?.id,
        serverURL: query.data?.Product?.company?.serverURL ?? routeServerURL,
    });

    return (
        <Loader query={query}>
            {(data) => {
                const product = data.Product;
                const imageSrc = getImage(product, "square") || getImage(product?.company, "square");
                const companyData = companyQuery.data?.Company;
                const properties = (product?.properties ?? []).filter((property) => property?.key || property?.value);
                const inventoryCount = typeof product?.inventory === "number" ? product.inventory : undefined;
                const inventory =
                    typeof inventoryCount === "number" ? inventoryCount.toLocaleString("en-US") : undefined;
                const price = product?.priceInUSDEnabled ? formatUsdFromCents(product?.priceInUSD) : null;
                const companyIdentity = companyData?.identity?.name
                    ? companyData.identity
                    : product?.company?.identity?.name
                      ? product.company.identity
                      : undefined;
                const allowedIdentities = companyData?.allowedIdentities || [];
                const disallowedIdentities = companyData?.disallowedIdentities || [];
                const canPurchase = isProductPurchasable(product);
                const orderNowLink = parseActionLink(product?.url);
                const isRent = product?.listingType === Product_ListingType.Rent;
                // A rent's link is its booking page, already offered as the main button.
                const orderLink = isRent ? undefined : parseActionLink(product?.url);
                const shareTitle = product?.name ?? "Product";
                const shareText = `Check out ${shareTitle} on NSwap.`;
                const renderPurchaseControl = (block: boolean) => {
                    if (!product?.id) {
                        return null;
                    }

                    if (canPurchase) {
                        return (
                            <AddToCartButtonGuard
                                block={block}
                                productId={product.id}
                                serverURL={product.serverURL ?? routeServerURL}
                                size="large"
                                maxAvailable={inventoryCount}
                                parameters={product.parameters}
                            />
                        );
                    }

                    if (orderNowLink && isRent) {
                        return (
                            <Button
                                block={block}
                                type="primary"
                                href={orderNowLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                size="large"
                            >
                                {bookingLinkLabel(orderNowLink)}
                            </Button>
                        );
                    }
                    return orderNowLink ? (
                        <Button block={block} type="primary" href={orderNowLink} size="large">
                            Order Now!
                        </Button>
                    ) : null;
                };
                const heroPurchaseControl = renderPurchaseControl(!md);

                return (
                    <CommonDetail
                        className="ProductDetail"
                        serverURL={product?.serverURL ?? routeServerURL}
                        reportPath={routes.productsServices.detail.getLink(product as Product)}
                        backTo={routes.productsServices.route}
                        backLabel="Back to products / services"
                        shareTitle={shareTitle}
                        shareText={shareText}
                        subscriptionTarget={
                            product
                                ? {
                                      collection: "products",
                                      targetID: product.id,
                                      serverURL: product.serverURL ?? routeServerURL,
                                      isSubscribed: product.isSubscribed,
                                  }
                                : undefined
                        }
                        header={
                            <Flex gap={md ? 28 : 16} align="start" className="EntityDetail__header ProductDetail__hero">
                                <Avatar
                                    shape="square"
                                    size={md ? 168 : 96}
                                    src={imageSrc || undefined}
                                    alt={shareTitle}
                                    className="ProductDetail__heroImage"
                                >
                                    {shareTitle.charAt(0).toUpperCase()}
                                </Avatar>
                                <Flex flex={1} vertical gap={10} className="EntityDetail__headerBody">
                                    <ProductDetailsSummary company={product?.company} />
                                    <Typography.Title level={1} className="EntityDetail__title ProductDetail__title">
                                        {product?.name}
                                    </Typography.Title>
                                    {product?.id && (
                                        <Flex gap={12} align="center" wrap className="ProductDetail__purchaseMeta">
                                            {price && (
                                                <Typography.Text className="ProductDetail__price">
                                                    {formatRentPeriod(product) ? `$${price} ${formatRentPeriod(product)}` : `$${price}`}
                                                </Typography.Text>
                                            )}
                                            {inventory && <Tag icon={<ShoppingOutlined />}>Inventory: {inventory}</Tag>}
                                            <CartItemCount
                                                productId={product.id}
                                                serverURL={product.serverURL ?? routeServerURL}
                                            />
                                        </Flex>
                                    )}
                                    {product && <ListingSummary listing={product} />}
                                    {heroPurchaseControl && (
                                        <div className="ProductDetail__heroPurchase">{heroPurchaseControl}</div>
                                    )}
                                </Flex>
                            </Flex>
                        }
                        beforeShare={
                            <>
                                <EntityGallery
                                    gallery={product?.gallery}
                                    serverURL={product?.serverURL ?? routeServerURL}
                                />
                                {isOwner && (
                                    <RouteButton
                                        to={routes.productsServices.edit.getLink(product as Product)}
                                        icon={<EditOutlined />}
                                        className="EntityDetail__editButton"
                                    >
                                        Edit
                                    </RouteButton>
                                )}
                                <Divider />
                                <Flex gap="32px" vertical>
                                    <EntityDescription
                                        description={product?.description}
                                        identity={companyIdentity}
                                        serverURL={product?.serverURL || routeServerURL}
                                        variant="detail"
                                    />
                                    <IdentityGroups
                                        allowedIdentities={allowedIdentities}
                                        disallowedIdentities={disallowedIdentities}
                                    />
                                </Flex>
                                {properties.length > 0 && (
                                    <>
                                        <Divider />
                                        <Typography.Title level={4}>Properties</Typography.Title>
                                        <Descriptions bordered column={1} size="small">
                                            {properties.map((property, index) => (
                                                <Descriptions.Item
                                                    key={property?.id ?? `${property?.key ?? "property"}-${index}`}
                                                    label={property?.key || "Property"}
                                                >
                                                    {property?.value}
                                                </Descriptions.Item>
                                            ))}
                                        </Descriptions>
                                    </>
                                )}
                                {product?.id && product.company?.id && (
                                    <ProductRelatedProductsSection product={product} />
                                )}
                            </>
                        }
                        actions={
                            <>
                                {renderPurchaseControl(false)}
                                {orderLink && <Button href={orderLink}>Visit Website</Button>}
                                {product?.company?.id && (
                                    <RouteButton to={routes.companies.detail.getLink(product.company as Company)}>
                                        View company
                                    </RouteButton>
                                )}
                            </>
                        }
                        sections={[
                            {
                                key: "comments",
                                children: (
                                    <EntityCommentsSection
                                        targetId={id!}
                                        relationTo={Comment_ReplyPostRelationshipInputRelationTo.Products}
                                        serverURL={product?.serverURL ?? routeServerURL}
                                    />
                                ),
                            },
                        ]}
                    />
                );
            }}
        </Loader>
    );
};

export default ProductServiceDetail;
