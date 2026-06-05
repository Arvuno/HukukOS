import {
  Hero,
  AudienceSection,
  FeatureGrid,
  SourceGroundedSection,
  MCPInfraSection,
  SafetySection,
  LandingCTA,
} from '@/components/landing';

export default function LandingPage() {
  return (
    <>
      <Hero />
      <AudienceSection />
      <FeatureGrid />
      <SourceGroundedSection />
      <MCPInfraSection />
      <SafetySection />
      <LandingCTA />
    </>
  );
}
