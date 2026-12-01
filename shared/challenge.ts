export interface ChallengeArtifact {
  id: string;
  label: string;
  status: "available" | "missing";
  sha256: string | null;
  href: string | null;
  kind: "source" | "data" | "evaluation" | "guide";
}
export interface ChallengeEvidence {
  official: {
    title: string;
    theme: string;
    sourceUrl: string;
    guidanceUrl: string;
    submissionOpens: string;
    submissionCloses: string;
    participation: "individual";
    registrationStatus: "unverified" | "participant_reported";
  };
  thesis: string;
  submissionComplete: false;
  criteria: {
    id: string;
    title: string;
    status: "partial" | "pending";
    explanation: string;
    artifactIds: string[];
  }[];
  pipeline: {
    id: string;
    label: string;
    status: "available" | "pending";
    detail: string;
    href: string | null;
  }[];
  artifacts: ChallengeArtifact[];
  dataProfiles: {
    domain: "retrace" | "kavach";
    counts: { train: number; validation: number; evaluation: number } | null;
    generatedRows: number | null;
    effectiveRowsAfterAdaptiveData: null;
    manifestSha256: string | null;
  }[];
  compactBaseResult: null;
  adaptedResult: null;
  modelRelease: { huggingFace: null; kaggle: null };
  blockers: string[];
}
