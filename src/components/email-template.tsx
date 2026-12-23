import { Body, Container, Head, Hr, Html, Link, Preview, Section, Text } from "@react-email/components";

interface NewMessageEmailProps {
  name: string;
  email: string;
  phone: string;
  message: string;
  /** Set when they asked for a call. */
  call?: { title: string; yours: string; theirs: string; calendar: string };
}

/** What arrives when someone sends the contact form or asks for a call. Replying to it goes to them. */
export const NewMessageEmail = ({ name, email, phone, message, call }: NewMessageEmailProps) => (
  <Html lang="en">
    <Head />
    <Body style={{ backgroundColor: "#ffffff", color: "#3d0a1c", fontFamily: "Helvetica, Arial, sans-serif" }}>
      <Preview>{message.slice(0, 120)}</Preview>
      <Container style={{ maxWidth: "580px", margin: "0 auto", padding: "24px 0 40px" }}>
        {call && (
          <Section style={{ backgroundColor: "#ffe5ae", padding: "18px 22px", marginBottom: "24px" }}>
            <Text style={{ ...text, fontWeight: 700 }}>{call.title}</Text>
            <Text style={text}>{call.yours}</Text>
            <Text style={text}>{call.theirs}</Text>
            <Text style={{ ...text, marginTop: "10px" }}>
              Reply to confirm the time and say how to pay, or{" "}
              <Link href={call.calendar} style={{ color: "#3d0a1c", textDecoration: "underline" }}>
                put it in your calendar
              </Link>
              .
            </Text>
          </Section>
        )}
        <Section>
          <Text style={{ ...text, whiteSpace: "pre-wrap" }}>{message}</Text>
        </Section>
        <Hr style={{ borderColor: "#e3d3d8", margin: "28px 0 20px" }} />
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
