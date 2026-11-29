import type { Metadata } from "next";
import { LegalHeading, LegalLink, LegalList, LegalPage, LegalText } from "@/components/legal/LegalPage";
import { siteConfig } from "@/constants/site";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: `How ${siteConfig.legalName} collects, uses and protects your information on this website and in the Byayamshala app.`,
  alternates: { canonical: "/privacy/" },
};

const mail = `mailto:${siteConfig.email}`;

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro={`What ${siteConfig.legalName} collects when you use this website or the Byayamshala app, why we need it, who else handles it, and how to have it deleted.`}
      updated="2026-11-28"
    >
      <LegalHeading>Who we are</LegalHeading>
      <LegalText>
        {siteConfig.legalName} is a gym and online coaching service at {siteConfig.address.street},{" "}
        {siteConfig.address.locality}, {siteConfig.address.region}, Nepal. We run this website and the Byayamshala mobile
        app for Android and iPhone. For anything about your data, write to{" "}
        <LegalLink href={mail}>{siteConfig.email}</LegalLink> or call {siteConfig.phone.display}.
      </LegalText>

      <LegalHeading>What we collect</LegalHeading>
      <LegalList
        items={[
          "Account details: your name, e-mail address, phone number and profile photo. If you sign in with Google, we receive your name, e-mail and photo from Google.",
          "Training profile: date of birth, city, height and weight, fitness goal, diet and food preferences, health conditions and injuries you tell us about, emergency contact, and when you prefer to train.",
          "What you log in the app: meals and meal photos, workouts, water, weigh-ins and progress photos.",
          "Membership records: your plans, dates and the payments the gym records for you. We don’t take card or wallet payments inside the app.",
          "Messages you send in the app’s chats, and the history of calls you make or receive (who, when and how long).",
          "Camera and microphone, only while you’re in a live class or call. Audio and video are streamed live to the other people in it and are not recorded.",
          "Device details for notifications: a push token and the phone’s platform, so we can send class reminders, messages and calls.",
          "On the website: what you type into the contact form or chat assistant, such as your name, phone number and question.",
        ]}
      />

      <LegalHeading>How we use it</LegalHeading>
      <LegalList
        items={[
          "To run your training: your coach and dietician use your profile and logs to build and adjust your workout and diet plans.",
          "To run live classes, calls and chat with your coach and the gym.",
          "To send notifications you’ve turned on, such as class reminders, new messages and incoming calls.",
          "To manage your membership, renewals and dues.",
          "To answer questions sent through the website. The website chat assistant uses Google’s Gemini service to draft replies.",
        ]}
      />
      <LegalText>We don’t sell your information, and we don’t show ads.</LegalText>

      <LegalHeading>Who else handles it</LegalHeading>
      <LegalText>
        Only people at the gym who need your data can see it: admins, and the trainer or dietician assigned to you. We
        use these services to run the app:
      </LegalText>
      <LegalList
        items={[
          "Google: Sign in with Google, Firebase Cloud Messaging for Android notifications, and Gemini for the website chat assistant.",
          "Apple: push notifications on iPhone.",
          "OneSignal: delivering notifications.",
          "Cloudflare: storing photos and files. Progress photos are private and only shown to you and your coaches.",
          "LiveKit: the video software for live classes and calls, running on our own servers.",
        ]}
      />

      <LegalHeading>How long we keep it</LegalHeading>
      <LegalText>
        We keep your account for as long as you’re a member or until you delete it. When an account is deleted, we
        erase your name, contact details, photo, body, diet and health details, progress photos, weigh-ins, and meal,
        workout and water logs, and you’re signed out on every device. The gym keeps your plan, payment and class
        attendance records and the text of messages you sent in chats, under “Deleted member”. The full list is on{" "}
        <LegalLink href="/delete-account/">Delete your account</LegalLink>.
      </LegalText>

      <LegalHeading>Your choices</LegalHeading>
      <LegalList
        items={[
          "See and correct your profile in the app under Me.",
          "Turn notifications on or off in the app under Me → Notifications, or in your phone’s settings.",
          "Allow or refuse camera, microphone and photo access in your phone’s settings. Live classes and photo uploads won’t work without them.",
          <>
            Delete your account in the app, or ask us to delete it: see{" "}
            <LegalLink href="/delete-account/">Delete your account</LegalLink>.
          </>,
        ]}
      />

      <LegalHeading>Security</LegalHeading>
      <LegalText>
        Everything between the app and our servers is encrypted (HTTPS). Passwords are stored only as secure hashes,
        and a password change signs out your other devices.
      </LegalText>

      <LegalHeading>Children</LegalHeading>
      <LegalText>
        The app is for adults (18 and over). We don’t knowingly collect data from anyone younger. If you think someone
        under 18 has an account, write to us and we’ll delete it.
      </LegalText>

      <LegalHeading>Changes</LegalHeading>
      <LegalText>
        If this policy changes, we’ll update the date at the top of this page. For a big change, we’ll also tell you
        in the app.
      </LegalText>
    </LegalPage>
  );
}
