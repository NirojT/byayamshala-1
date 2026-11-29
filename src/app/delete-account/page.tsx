import type { Metadata } from "next";
import { LegalHeading, LegalLink, LegalList, LegalPage, LegalText } from "@/components/legal/LegalPage";
import { siteConfig } from "@/constants/site";

export const metadata: Metadata = {
  title: "Delete your account",
  description: "How to delete your Byayamshala app account, and what is erased and kept.",
  alternates: { canonical: "/delete-account/" },
};

const request = `mailto:${siteConfig.email}?subject=${encodeURIComponent("Delete my Byayamshala account")}&body=${encodeURIComponent(
  "Please delete my Byayamshala app account.\n\nE-mail I sign in with: \nPhone number (optional): ",
)}`;

export default function DeleteAccountPage() {
  return (
    <LegalPage
      title="Delete your account"
      intro="You can delete your Byayamshala app account yourself in the app, or ask us to do it for you."
      updated="2026-11-28"
    >
      <LegalHeading>In the app</LegalHeading>
      <LegalList
        items={[
          "Open the Byayamshala app and sign in.",
          "Go to Me and scroll to the bottom.",
          "Tap Delete account and confirm.",
          "Just signed up? On the first question screen, or at the bottom of the screen where you wait for the gym to set up your plan, tap Delete my account.",
        ]}
      />
      <LegalText>Your account is deleted right away and you’re signed out on every device.</LegalText>

      <LegalHeading>Without the app</LegalHeading>
      <LegalText>
        <LegalLink href={request}>E-mail {siteConfig.email}</LegalLink> from the address you sign in with, and ask us
        to delete your account. Our team erases it the same way as the app does, within 7 days, and lets you know. You
        can also ask at the front desk or call {siteConfig.phone.display}.
      </LegalText>

      <LegalHeading>What is erased</LegalHeading>
      <LegalList
        items={[
          "Your name, e-mail address, phone number and profile photo",
          "Date of birth, address, country, emergency contact and the notes on your profile",
          "Your height, weights, goal, diet and food preferences, health conditions, injuries, training times and home equipment",
          "Your progress photos, weigh-ins and measurements, and your meal (with photos), workout and water logs",
          "Your notifications, your Google sign-in link, your password and every signed-in session",
          "Your phone’s notification registration, so you stop getting notifications",
          "Your name and contact details on the enquiry you made before joining",
        ]}
      />

      <LegalHeading>What is kept</LegalHeading>
      <LegalText>
        The gym keeps the records it needs for its accounts and its classes: your plans, payments and class attendance,
        and the text of messages you sent in chats (so the other people in a chat can still follow it). Your name on
        all of these is replaced with “Deleted member”. You can sign up again later with the same e-mail or Google
        account. You’ll start with a fresh account.
      </LegalText>
      <LegalText>
        Staff accounts are removed by the gym’s admin. More in our{" "}
        <LegalLink href="/privacy/">Privacy Policy</LegalLink>.
      </LegalText>
    </LegalPage>
  );
}
