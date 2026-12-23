import { Body, Container, Head, Hr, Html, Preview, Section, Text } from "@react-email/components";

interface NewMessageEmailProps {
  name: string;
  email: string;
  phone: string;
  message: string;
}

/** What arrives when someone sends the contact form. Replying to it goes to them. */
export const NewMessageEmail = ({ name, email, phone, message }: NewMessageEmailProps) => (
  <Html lang="en">
    <Head />
    <Body style={{ backgroundColor: "#ffffff", color: "#0b1440", fontFamily: "Helvetica, Arial, sans-serif" }}>
      <Preview>{message.slice(0, 120)}</Preview>
      <Container style={{ maxWidth: "580px", margin: "0 auto", padding: "24px 0 40px" }}>
        <Section>
          <Text style={{ ...text, whiteSpace: "pre-wrap" }}>{message}</Text>
        </Section>
        <Hr style={{ borderColor: "#c8cede", margin: "28px 0 20px" }} />
        <Section>
          <Text style={{ ...text, fontWeight: 700 }}>{name}</Text>
          <Text style={text}>{email}</Text>
          {phone && <Text style={text}>{phone}</Text>}
        </Section>
      </Container>
    </Body>
  </Html>
);

const text = { fontSize: "17px", lineHeight: "1.5", margin: 0 };
