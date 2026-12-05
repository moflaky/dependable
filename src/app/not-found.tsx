import { Container } from "@/components/container";
import { Message } from "@/components/message";
import { SearchBox } from "@/components/search/search-box";

export default function NotFound() {
  return (
    <Container>
      <Message title="Nothing here">
        <p>That page doesn&apos;t exist. Looking for a package?</p>
        <SearchBox size="md" />
      </Message>
    </Container>
  );
}
