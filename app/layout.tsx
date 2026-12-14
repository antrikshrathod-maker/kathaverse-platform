 import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
title: {
default: "KATHAVERSE — Stories Beyond Imagination",
template: "%s | KATHAVERSE",
},
description:
"Discover manga, manhwa, and original stories. Enter extraordinary worlds with KATHAVERSE.",
};

export default function RootLayout({
children,
}: Readonly<{
children: React.ReactNode;
}>) {
return (
<html lang="en">
<body>{children}</body>
</html>
);
}