const { loadEnvConfig } = require("@next/env");

loadEnvConfig(process.cwd());

/** @type {import('next').NextConfig} */
const nextConfig = {
    transpilePackages: ["@liberland/marketplace-contracts"],
    // These values become part of the browser code; the Solana RPC address holds a key, so webpack() below keeps it out.
    env: Object.fromEntries(
        Object.entries(process.env).filter(([key]) => key.startsWith("REACT_APP_") && key !== "REACT_APP_HELIUS"),
    ),
    async headers() {
        // Pages load no plugins and set no <base>; wallets, maps and embeds stay free to load what they need.
        return [{
            source: "/((?!api/|_next/|\\.well-known/|sitemaps/).*)",
            headers: [{ key: "Content-Security-Policy", value: "object-src 'none'; base-uri 'self'" }],
        }];
    },
    async rewrites() {
        return [{ source: "/LLM.txt", destination: "/api/guide" }, {
            source: "/.well-known/oauth-protected-resource/api/mcp",
            destination: "/api/oauth-protected-resource",
        }, {
            source: "/.well-known/oauth-protected-resource",
            destination: "/api/poppy-resource",
        }, { source: "/.well-known/:path*", destination: "/api/agent-discovery/:path*" },
        ...["robots.txt", "openapi.json", "auth.md", "auth.txt"].map((path) => ({ source: `/${path}`, destination: `/api/agent-discovery/${path}` })),
        { source: "/api/mcp/server-card", destination: "/api/agent-discovery/mcp/server-card.json" }];
    },
    webpack(config, { isServer, webpack }) {
        if (isServer) {
            // Deployments may have .env only while they build, so the server code keeps the address it was built with.
            config.plugins.push(
                new webpack.DefinePlugin({
                    "process.env.BUILD_SOLANA_RPC_URL": JSON.stringify(
                        process.env.SOLANA_RPC_URL || process.env.REACT_APP_HELIUS || "",
                    ),
                }),
            );
        }
        config.module.rules.push({
            test: /\.md$/i,
            type: "asset/source",
        });

        return config;
    },
};

module.exports = nextConfig;
