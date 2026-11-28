import { Box, Button, Heading, List, Text, VStack } from "@chakra-ui/react";
import NextLink from "next/link";
import { Meta } from "../components/Meta";
import { PageShell } from "../components/PageShell";

const Page = () => {
    return (
        <Box as="section" position="relative" w="100%" p="6" marginTop="2">
        <VStack align="left">
            <Heading as="h1">404 | Page not found</Heading>
            <Text>The page you were looking for could not be found.</Text>
            <List.Root ps="5">
                <List.Item>There is an error in the URL entered into your web browser. Please check the URL and try again.</List.Item>
                <List.Item>The page you are looking for has been moved or deleted.</List.Item>
            </List.Root>
            <Button asChild variant="outline" size="sm" alignSelf="start">
                <NextLink href="/">Go home</NextLink>
            </Button>
        </VStack>
        </Box>
    );
};

export default function Error() {
    return (
        <>
            <Meta title="Page not found • Kevin Wong" noindex />
            <PageShell>
                <Page />
            </PageShell>
        </>
    );
}
