"use client";

import Image from "next/image";
import { useState } from "react";
import {
  RiAddLine,
  RiArrowLeftLine,
  RiArrowRightLine,
  RiCheckDoubleLine,
  RiCheckLine,
  RiCloseLine,
  RiFileTextLine,
  RiShieldCheckLine,
  RiUploadCloud2Line,
} from "@remixicon/react";
import { ThemeToggle } from "@/components/application/theme/theme-toggle";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { IconButton } from "@/components/base/buttons/icon-button";
import { Checkbox } from "@/components/base/checkbox/checkbox";
import { Input } from "@/components/base/input/input";
import { Label } from "@/components/base/input/label";
import { Select, SelectItem } from "@/components/base/select/select";
import { toast } from "@/components/base/toast/toast";
import { BrandWordmark } from "@/components/layout/brand-wordmark";
import type { DoctorDegree } from "@/modules/doctors/doctors.types";
import { cx } from "@/utils/cx";

const EMPTY_DEGREE: DoctorDegree = {
  institution: "",
  passedYear: "",
  degree: "",
};

const STEPS = [
  { id: 1, label: "Personal" },
  { id: 2, label: "License" },
  { id: 3, label: "Degrees" },
  { id: 4, label: "KYC Docs" },
  { id: 5, label: "Review" },
] as const;

async function uploadPublicFile(
  file: File,
  kind: "avatar" | "document"
): Promise<string> {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("kind", kind);
  const res = await fetch("/api/v1/public/upload", {
    method: "POST",
    body: fd,
  });
  const json = (await res.json()) as {
    success: boolean;
    data?: { url: string };
    error?: { message?: string };
  };
  if (!res.ok || !json.success || !json.data?.url) {
    throw new Error(json.error?.message || "Upload failed");
  }
  return json.data.url;
}

function DocumentUploadBox({
  label,
  hint,
  required,
  value,
  onUploaded,
  onClear,
}: {
  label: string;
  hint: string;
  required?: boolean;
  value: string;
  onUploaded: (url: string) => void;
  onClear: () => void;
}) {
  const [uploading, setUploading] = useState(false);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadPublicFile(file, "document");
      onUploaded(url);
      toast.success(`${label} uploaded`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  return (
    <div className="rounded-2xl border border-separator-border bg-background-primary-default p-4 space-y-2.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-body-medium font-medium text-text-primary">
            {label}{" "}
            {required && <span className="text-text-error-primary">*</span>}
          </p>
          <p className="text-caption-1-regular text-text-tertiary">{hint}</p>
        </div>
        {value && (
          <Chip color="lime" variant="caption">
            Uploaded
          </Chip>
        )}
      </div>

      {value ? (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-separator-border bg-background-secondary-default px-3 py-2">
          <a
            href={value}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-caption-1-medium text-accent-500 hover:underline truncate"
          >
            <RiFileTextLine className="size-4 shrink-0" />
            <span className="truncate">View uploaded document</span>
          </a>
          <IconButton
            type="button"
            icon={RiCloseLine}
            size="small"
            aria-label={`Remove ${label}`}
            onClick={onClear}
          />
        </div>
      ) : (
        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-separator-border bg-background-secondary-default/60 px-4 py-4 text-caption-1-medium text-text-secondary hover:border-accent-500/60 hover:text-text-primary transition-colors">
          <RiUploadCloud2Line className="size-4 text-accent-500" />
          <span>
            {uploading
              ? "Uploading..."
              : "Click to upload (JPEG, PNG, WEBP, PDF • max 5MB)"}
          </span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            onChange={handleFileChange}
            disabled={uploading}
            className="sr-only"
          />
        </label>
      )}
    </div>
  );
}

export function DoctorRegisterClient() {
  const [step, setStep] = useState<number>(1);

  // Step 1: Personal & Contact
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [district, setDistrict] = useState("");
  const [dob, setDob] = useState("");
  const [gender, setGender] = useState<"Male" | "Female" | "Other">("Male");
  const [image, setImage] = useState("");
  const [avatarUploading, setAvatarUploading] = useState(false);

  // Step 2: License & Practice
  const [licensingAuthority, setLicensingAuthority] = useState("BMDC");
  const [licenseId, setLicenseId] = useState("");
  const [licenseIssueDate, setLicenseIssueDate] = useState("");
  const [licenseExpiryDate, setLicenseExpiryDate] = useState("");
  const [specialization, setSpecialization] = useState("");
  const [visitingFee, setVisitingFee] = useState("1000");
  const [hospitalAffiliation, setHospitalAffiliation] = useState("");
  const [experienceYears, setExperienceYears] = useState("2");
  const [languages, setLanguages] = useState("Bengali, English");
  const [bio, setBio] = useState("");

  // Step 3: Degrees
  const [degrees, setDegrees] = useState<DoctorDegree[]>([
    { ...EMPTY_DEGREE },
  ]);

  // Step 4: KYC Documents
  const [nationalIdNumber, setNationalIdNumber] = useState("");
  const [licenseDocumentUrl, setLicenseDocumentUrl] = useState("");
  const [nidDocumentUrl, setNidDocumentUrl] = useState("");
  const [certificateDocumentUrls, setCertificateDocumentUrls] = useState<
    string[]
  >([]);
  const [extraCertUploading, setExtraCertUploading] = useState(false);

  // Step 5: Declaration & Submission
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedResult, setSubmittedResult] = useState<{
    id: string;
    emailSent: boolean;
  } | null>(null);

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarUploading(true);
    try {
      const url = await uploadPublicFile(file, "avatar");
      setImage(url);
      toast.success("Profile photo uploaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setAvatarUploading(false);
      e.target.value = "";
    }
  }

  async function handleExtraCertChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setExtraCertUploading(true);
    try {
      const url = await uploadPublicFile(file, "document");
      setCertificateDocumentUrls((prev) => [...prev, url]);
      toast.success("Certificate uploaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setExtraCertUploading(false);
      e.target.value = "";
    }
  }

  function validateStep(targetStep: number): boolean {
    if (targetStep === 1) {
      if (name.trim().length < 2) {
        toast.error("Please enter your full name.");
        return false;
      }
      if (!email.trim().includes("@")) {
        toast.error("Please enter a valid email address.");
        return false;
      }
      if (phone.trim().length < 6) {
        toast.error("Please enter a valid phone number.");
        return false;
      }
      if (district.trim().length < 2) {
        toast.error("Please enter your practice district.");
        return false;
      }
      if (!dob) {
        toast.error("Please select your date of birth.");
        return false;
      }
    } else if (targetStep === 2) {
      if (licensingAuthority.trim().length < 2 || licenseId.trim().length < 3) {
        toast.error("Please enter your licensing authority and license ID.");
        return false;
      }
      if (!licenseIssueDate || !licenseExpiryDate) {
        toast.error("Please enter both license issue and expiry dates.");
        return false;
      }
      const expiry = new Date(licenseExpiryDate);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (!Number.isNaN(expiry.getTime()) && expiry < today) {
        toast.error("Medical license expiry date cannot be in the past.");
        return false;
      }
      if (specialization.trim().length < 2) {
        toast.error("Please enter your primary specialization.");
        return false;
      }
      if (hospitalAffiliation.trim().length < 2) {
        toast.error("Please enter your current hospital or clinic affiliation.");
        return false;
      }
      if (languages.trim().length < 2) {
        toast.error("Please enter your consultation languages.");
        return false;
      }
    } else if (targetStep === 3) {
      const validDegree = degrees.every(
        (d) =>
          d.degree.trim().length >= 2 &&
          d.institution.trim().length >= 2 &&
          d.passedYear.trim().length >= 4
      );
      if (!validDegree) {
        toast.error(
          "Please complete degree, institution, and passing year for all entries."
        );
        return false;
      }
    } else if (targetStep === 4) {
      const nidDigits = nationalIdNumber.replace(/[\s-]/g, "");
      if (!/^(\d{10}|\d{13}|\d{17})$/.test(nidDigits)) {
        toast.error("National ID must be 10, 13, or 17 digits.");
        return false;
      }
      if (!licenseDocumentUrl) {
        toast.error("Please upload your Medical License Certificate.");
        return false;
      }
      if (!nidDocumentUrl) {
        toast.error("Please upload your Government ID / NID document.");
        return false;
      }
    }
    return true;
  }

  function handleNext() {
    if (!validateStep(step)) return;
    setStep((s) => Math.min(STEPS.length, s + 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleBack() {
    setStep((s) => Math.max(1, s - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validateStep(4)) {
      setStep(4);
      return;
    }
    if (!acceptedTerms) {
      toast.error(
        "Please certify that your submitted credentials are authentic."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/public/doctor-registrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          phone,
          district,
          dob,
          gender,
          degrees,
          licenseId,
          licensingAuthority,
          licenseIssueDate,
          licenseExpiryDate,
          nationalIdNumber,
          specialization,
          visitingFee: Number(visitingFee),
          hospitalAffiliation,
          experienceYears: Number(experienceYears),
          languages,
          bio,
          image,
          licenseDocumentUrl,
          nidDocumentUrl,
          certificateDocumentUrls,
          acceptedTerms,
        }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: { id: string; status: string; emailSent: boolean };
        error?: { message?: string };
      };

      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error?.message || "Submission failed");
      }

      setSubmittedResult({
        id: json.data.id,
        emailSent: json.data.emailSent,
      });
      toast.success("Application submitted for verification!");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to submit application"
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative min-h-dvh w-full overflow-hidden bg-background-primary-default text-text-primary flex flex-col items-center justify-center px-4 py-12 sm:px-6">
      {/* Login-style Segmented Theme Switch */}
      <div className="absolute top-6 right-6 z-20">
        <ThemeToggle appearance="segmented" size="small" />
      </div>

      <div className="relative z-10 w-full max-w-3xl space-y-6">
        {/* Centered MediTouch Brand Header */}
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="flex items-center gap-2.5">
            <Image
              src="/images/meditouch-standalone-logo.svg"
              alt="MediTouch Logo"
              width={40}
              height={40}
              className="object-contain"
              priority
            />
            <BrandWordmark className="text-title-1-regular" />
          </div>
          <h1 className="font-[family-name:var(--font-bricolage)] text-title-1-semibold text-text-primary">
            Doctor Onboarding &amp; Credentialing
          </h1>
          <p className="max-w-xl text-body-regular text-text-secondary">
            Apply to join MediTouch as a verified specialist. All credentials
            undergo manual review before account activation.
          </p>
        </div>

        {submittedResult ? (
          <div className="rounded-3xl border border-separator-border bg-background-secondary-default p-8 text-center shadow-md space-y-4">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-status-lime-background text-status-lime-text">
              <RiCheckDoubleLine className="size-7" />
            </div>
            <h2 className="text-title-1-semibold text-text-primary">
              Application Submitted for Verification
            </h2>
            <p className="mx-auto max-w-lg text-body-regular text-text-secondary">
              Thank you,{" "}
              <span className="font-semibold text-text-primary">{name}</span>.
              Our medical credentialing team will review your{" "}
              {licensingAuthority} license and KYC documents shortly. Once
              approved, your login credentials will be sent to{" "}
              <span className="font-semibold text-text-primary">{email}</span>.
            </p>
            <div className="inline-flex items-center gap-2 rounded-full border border-separator-border bg-background-primary-default px-4 py-1.5 text-caption-1-regular text-text-secondary">
              <span>Application Reference:</span>
              <code className="font-mono font-semibold text-text-primary">
                {submittedResult.id}
              </code>
            </div>
            <div className="pt-2">
              <Button
                variant="secondary"
                className="rounded-full"
                onClick={() => window.location.reload()}
              >
                Submit Another Application
              </Button>
            </div>
          </div>
        ) : (
          <div className="rounded-3xl border border-separator-border bg-background-secondary-default p-5 sm:p-7 shadow-md space-y-6">
            {/* Stepper Progress Bar */}
            <nav aria-label="Registration steps" className="pb-2">
              <ol className="flex items-center justify-between gap-2">
                {STEPS.map((item, idx) => {
                  const isCurrent = step === item.id;
                  const isCompleted = step > item.id;
                  const canJump = item.id < step;
                  return (
                    <li
                      key={item.id}
                      className="flex flex-1 items-center gap-2 last:flex-none"
                    >
                      <button
                        type="button"
                        disabled={!canJump}
                        onClick={() => {
                          if (canJump) setStep(item.id);
                        }}
                        className={cx(
                          "flex items-center gap-2 text-left transition-opacity",
                          canJump ? "cursor-pointer" : "cursor-default"
                        )}
                      >
                        <span
                          className={cx(
                            "flex size-8 shrink-0 items-center justify-center rounded-full border text-caption-1-semibold transition-colors",
                            isCompleted
                              ? "border-accent-500 bg-accent-500 text-white"
                              : isCurrent
                                ? "border-accent-500 bg-accent-500/15 text-accent-500"
                                : "border-separator-border bg-background-primary-default text-text-tertiary"
                          )}
                        >
                          {isCompleted ? (
                            <RiCheckLine className="size-4" />
                          ) : (
                            item.id
                          )}
                        </span>
                        <span
                          className={cx(
                            "hidden sm:inline text-caption-1-medium whitespace-nowrap",
                            isCurrent || isCompleted
                              ? "text-text-primary"
                              : "text-text-tertiary"
                          )}
                        >
                          {item.label}
                        </span>
                      </button>

                      {idx < STEPS.length - 1 && (
                        <div
                          aria-hidden
                          className={cx(
                            "h-px flex-1",
                            step > item.id
                              ? "bg-accent-500"
                              : "bg-separator-border"
                          )}
                        />
                      )}
                    </li>
                  );
                })}
              </ol>
            </nav>

            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Step 1: Personal & Contact */}
              {step === 1 && (
                <section className="space-y-4">
                  <div className="border-b border-separator-border pb-2">
                    <h2 className="text-title-3-semibold text-text-primary">
                      Personal &amp; Contact Information
                    </h2>
                    <p className="text-caption-1-regular text-text-tertiary">
                      Provide your legal name and primary contact details.
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Input
                      label="Full Name (with title)"
                      value={name}
                      onChange={setName}
                      placeholder="Dr. Ayesha Rahman"
                      isRequired
                      fieldClassName="rounded-full h-10 px-4 dark:border dark:border-neutral-700/80"
                    />
                    <Input
                      label="Email Address"
                      type="email"
                      value={email}
                      onChange={setEmail}
                      placeholder="doctor@example.com"
                      isRequired
                      fieldClassName="rounded-full h-10 px-4 dark:border dark:border-neutral-700/80"
                    />
                    <Input
                      label="Phone Number"
                      value={phone}
                      onChange={setPhone}
                      placeholder="+88017XXXXXXXX"
                      isRequired
                      fieldClassName="rounded-full h-10 px-4 dark:border dark:border-neutral-700/80"
                    />
                    <Input
                      label="Practice District"
                      value={district}
                      onChange={setDistrict}
                      placeholder="Dhaka"
                      isRequired
                      fieldClassName="rounded-full h-10 px-4 dark:border dark:border-neutral-700/80"
                    />
                    <Input
                      label="Date of Birth"
                      type="date"
                      value={dob}
                      onChange={setDob}
                      isRequired
                      fieldClassName="rounded-full h-10 px-4 dark:border dark:border-neutral-700/80"
                    />
                    <div className="space-y-1">
                      <Label>Gender</Label>
                      <Select
                        aria-label="Gender"
                        selectedKey={gender}
                        onSelectionChange={(k) =>
                          setGender(
                            (String(k) as "Male" | "Female" | "Other") || "Male"
                          )
                        }
                        triggerClassName="rounded-full h-10 px-4 justify-between dark:border-neutral-700/80"
                      >
                        <SelectItem id="Male">Male</SelectItem>
                        <SelectItem id="Female">Female</SelectItem>
                        <SelectItem id="Other">Other</SelectItem>
                      </Select>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-separator-border bg-background-primary-default px-4 py-2 text-caption-1-medium text-text-primary hover:border-accent-500/60 transition-colors">
                      <RiUploadCloud2Line className="size-4 text-accent-500" />
                      <span>
                        {avatarUploading
                          ? "Uploading photo..."
                          : image
                            ? "Change Profile Photo"
                            : "Upload Profile Photo (Optional)"}
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleAvatarChange}
                        disabled={avatarUploading}
                        className="sr-only"
                      />
                    </label>
                    {image && (
                      <a
                        href={image}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-caption-1-medium text-accent-500 hover:underline"
                      >
                        Photo uploaded
                      </a>
                    )}
                  </div>
                </section>
              )}

              {/* Step 2: License & Practice */}
              {step === 2 && (
                <section className="space-y-4">
                  <div className="border-b border-separator-border pb-2">
                    <h2 className="text-title-3-semibold text-text-primary">
                      Medical License &amp; Practice Details
                    </h2>
                    <p className="text-caption-1-regular text-text-tertiary">
                      Enter your active medical registration and clinical practice
                      information.
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Input
                      label="Licensing Authority"
                      value={licensingAuthority}
                      onChange={setLicensingAuthority}
                      placeholder="BMDC"
                      isRequired
                      fieldClassName="rounded-full h-10 px-4 dark:border dark:border-neutral-700/80"
                    />
                    <Input
                      label="Medical License / Registration ID"
                      value={licenseId}
                      onChange={setLicenseId}
                      placeholder="BMDC-A-78452"
                      isRequired
                      fieldClassName="rounded-full h-10 px-4 dark:border dark:border-neutral-700/80"
                    />
                    <Input
                      label="License Issue Date"
                      type="date"
                      value={licenseIssueDate}
                      onChange={setLicenseIssueDate}
                      isRequired
                      fieldClassName="rounded-full h-10 px-4 dark:border dark:border-neutral-700/80"
                    />
                    <Input
                      label="License Expiry Date"
                      type="date"
                      value={licenseExpiryDate}
                      onChange={setLicenseExpiryDate}
                      isRequired
                      fieldClassName="rounded-full h-10 px-4 dark:border dark:border-neutral-700/80"
                    />
                    <Input
                      label="Primary Specialization"
                      value={specialization}
                      onChange={setSpecialization}
                      placeholder="Cardiology"
                      isRequired
                      fieldClassName="rounded-full h-10 px-4 dark:border dark:border-neutral-700/80"
                    />
                    <Input
                      label="Visiting / Consultation Fee (৳)"
                      type="number"
                      value={visitingFee}
                      onChange={setVisitingFee}
                      isRequired
                      fieldClassName="rounded-full h-10 px-4 dark:border dark:border-neutral-700/80"
                    />
                    <Input
                      label="Current Hospital / Clinic Affiliation"
                      value={hospitalAffiliation}
                      onChange={setHospitalAffiliation}
                      placeholder="Dhaka Medical College Hospital"
                      isRequired
                      fieldClassName="rounded-full h-10 px-4 dark:border dark:border-neutral-700/80"
                    />
                    <Input
                      label="Years of Clinical Experience"
                      type="number"
                      value={experienceYears}
                      onChange={setExperienceYears}
                      isRequired
                      fieldClassName="rounded-full h-10 px-4 dark:border dark:border-neutral-700/80"
                    />
                    <Input
                      label="Consultation Languages"
                      value={languages}
                      onChange={setLanguages}
                      placeholder="Bengali, English"
                      isRequired
                      fieldClassName="rounded-full h-10 px-4 dark:border dark:border-neutral-700/80"
                      className="sm:col-span-2"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="doctor-bio">
                      Short Clinical Bio (Optional)
                    </Label>
                    <textarea
                      id="doctor-bio"
                      rows={3}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="Briefly describe your clinical background, sub-specialties, and patient care focus..."
                      className="w-full rounded-2xl border border-separator-border dark:border-neutral-700/80 bg-background-primary-default px-4 py-2.5 text-body-regular text-text-primary placeholder:text-text-tertiary focus:outline-none focus:ring-2 focus:ring-accent-500/40"
                    />
                  </div>
                </section>
              )}

              {/* Step 3: Academic Degrees */}
              {step === 3 && (
                <section className="space-y-3">
                  <div className="flex items-center justify-between border-b border-separator-border pb-2">
                    <div>
                      <h2 className="text-title-3-semibold text-text-primary">
                        Academic Degrees &amp; Qualifications
                      </h2>
                      <p className="text-caption-1-regular text-text-tertiary">
                        Add your MBBS, FCPS, MD, MS, or fellowship degrees.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      size="small"
                      leadingIcon={RiAddLine}
                      className="rounded-full shrink-0"
                      onClick={() =>
                        setDegrees((prev) => [...prev, { ...EMPTY_DEGREE }])
                      }
                    >
                      Add Degree
                    </Button>
                  </div>

                  {degrees.map((deg, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_110px_auto] gap-2.5 items-end rounded-2xl border border-separator-border p-3"
                    >
                      <Input
                        label="Degree / Qualification"
                        value={deg.degree}
                        onChange={(v) =>
                          setDegrees((prev) =>
                            prev.map((d, i) =>
                              i === idx ? { ...d, degree: v } : d
                            )
                          )
                        }
                        placeholder="MBBS / FCPS"
                        isRequired
                        fieldClassName="rounded-full h-9 px-3.5 dark:border dark:border-neutral-700/80"
                      />
                      <Input
                        label="Institution"
                        value={deg.institution}
                        onChange={(v) =>
                          setDegrees((prev) =>
                            prev.map((d, i) =>
                              i === idx ? { ...d, institution: v } : d
                            )
                          )
                        }
                        placeholder="Dhaka Medical College"
                        isRequired
                        fieldClassName="rounded-full h-9 px-3.5 dark:border dark:border-neutral-700/80"
                      />
                      <Input
                        label="Year"
                        value={deg.passedYear}
                        onChange={(v) =>
                          setDegrees((prev) =>
                            prev.map((d, i) =>
                              i === idx ? { ...d, passedYear: v } : d
                            )
                          )
                        }
                        placeholder="2018"
                        isRequired
                        fieldClassName="rounded-full h-9 px-3.5 dark:border dark:border-neutral-700/80"
                      />
                      <IconButton
                        type="button"
                        icon={RiCloseLine}
                        size="small"
                        aria-label="Remove degree"
                        disabled={degrees.length <= 1}
                        onClick={() =>
                          setDegrees((prev) => prev.filter((_, i) => i !== idx))
                        }
                      />
                    </div>
                  ))}
                </section>
              )}

              {/* Step 4: KYC & Verification Documents */}
              {step === 4 && (
                <section className="space-y-4">
                  <div className="border-b border-separator-border pb-2">
                    <h2 className="text-title-3-semibold text-text-primary">
                      KYC &amp; Verification Documents
                    </h2>
                    <p className="text-caption-1-regular text-text-tertiary">
                      Upload clear scans or PDFs for manual administrator
                      verification.
                    </p>
                  </div>

                  <Input
                    label="National ID (NID) Number"
                    value={nationalIdNumber}
                    onChange={setNationalIdNumber}
                    placeholder="10, 13, or 17 digit NID number"
                    isRequired
                    fieldClassName="rounded-full h-10 px-4 dark:border dark:border-neutral-700/80"
                  />

                  <div className="grid gap-4 sm:grid-cols-2">
                    <DocumentUploadBox
                      label="Medical License Certificate"
                      hint="Clear scan or PDF of your BMDC / Medical Council registration."
                      required
                      value={licenseDocumentUrl}
                      onUploaded={setLicenseDocumentUrl}
                      onClear={() => setLicenseDocumentUrl("")}
                    />
                    <DocumentUploadBox
                      label="Government NID / Passport"
                      hint="Front/back scan or PDF matching your legal name."
                      required
                      value={nidDocumentUrl}
                      onUploaded={setNidDocumentUrl}
                      onClear={() => setNidDocumentUrl("")}
                    />
                  </div>

                  <div className="rounded-2xl border border-separator-border bg-background-primary-default p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-body-medium font-medium text-text-primary">
                          Degree &amp; Fellowship Certificates (Optional)
                        </p>
                        <p className="text-caption-1-regular text-text-tertiary">
                          Upload supporting MBBS / FCPS / MD / MS certificates.
                        </p>
                      </div>
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-separator-border bg-background-secondary-default px-3.5 py-1.5 text-caption-1-medium text-text-primary hover:border-accent-500/60">
                        <RiUploadCloud2Line className="size-4 text-accent-500" />
                        <span>
                          {extraCertUploading
                            ? "Uploading..."
                            : "Add Certificate"}
                        </span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,application/pdf"
                          onChange={handleExtraCertChange}
                          disabled={extraCertUploading}
                          className="sr-only"
                        />
                      </label>
                    </div>

                    {certificateDocumentUrls.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {certificateDocumentUrls.map((url, idx) => (
                          <div
                            key={`${url}-${idx}`}
                            className="inline-flex items-center gap-2 rounded-full border border-separator-border bg-background-secondary-default px-3 py-1 text-caption-1-regular"
                          >
                            <a
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-accent-500 hover:underline"
                            >
                              Certificate #{idx + 1}
                            </a>
                            <button
                              type="button"
                              onClick={() =>
                                setCertificateDocumentUrls((prev) =>
                                  prev.filter((_, i) => i !== idx)
                                )
                              }
                              className="text-text-tertiary hover:text-text-primary"
                              aria-label={`Remove certificate ${idx + 1}`}
                            >
                              <RiCloseLine className="size-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </section>
              )}

              {/* Step 5: Review & Submit */}
              {step === 5 && (
                <section className="space-y-4">
                  <div className="border-b border-separator-border pb-2">
                    <h2 className="text-title-3-semibold text-text-primary">
                      Review &amp; Declaration
                    </h2>
                    <p className="text-caption-1-regular text-text-tertiary">
                      Confirm your details before submitting for verification.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl border border-separator-border bg-background-primary-default p-4 text-caption-1-regular">
                    <div>
                      <p className="text-text-tertiary">Applicant</p>
                      <p className="font-semibold text-text-primary">{name}</p>
                      <p className="text-text-secondary">
                        {email} • {phone}
                      </p>
                    </div>
                    <div>
                      <p className="text-text-tertiary">License &amp; Specialty</p>
                      <p className="font-semibold text-text-primary">
                        {licensingAuthority}: {licenseId}
                      </p>
                      <p className="text-text-secondary">
                        {specialization} • ৳{Number(visitingFee).toLocaleString()}
                      </p>
                    </div>
                    <div>
                      <p className="text-text-tertiary">Affiliation &amp; District</p>
                      <p className="font-medium text-text-primary">
                        {hospitalAffiliation}
                      </p>
                      <p className="text-text-secondary">
                        {district} • {experienceYears} yrs experience
                      </p>
                    </div>
                    <div>
                      <p className="text-text-tertiary">Documents &amp; Degrees</p>
                      <p className="font-medium text-text-primary">
                        {degrees.length} degree(s) • NID {nationalIdNumber}
                      </p>
                      <p className="text-status-lime-text">
                        License &amp; NID attached
                        {certificateDocumentUrls.length > 0
                          ? ` + ${certificateDocumentUrls.length} certificate(s)`
                          : ""}
                      </p>
                    </div>
                  </div>

                  <Checkbox
                    isSelected={acceptedTerms}
                    onChange={setAcceptedTerms}
                  >
                    <span className="text-body-2-regular text-text-secondary">
                      I certify that all personal, medical license, and academic
                      information provided above is accurate and authentic, and I
                      consent to manual credential verification by MediTouch
                      administrators.
                    </span>
                  </Checkbox>
                </section>
              )}

              {/* Stepper Navigation Footer */}
              <div className="flex items-center justify-between gap-3 border-t border-separator-border pt-5">
                {step > 1 ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="medium"
                    leadingIcon={RiArrowLeftLine}
                    onClick={handleBack}
                    className="rounded-full px-5"
                  >
                    Back
                  </Button>
                ) : (
                  <span className="text-caption-1-regular text-text-tertiary">
                    Step {step} of {STEPS.length}
                  </span>
                )}

                {step < STEPS.length ? (
                  <Button
                    type="button"
                    variant="primary"
                    size="medium"
                    trailingIcon={RiArrowRightLine}
                    onClick={handleNext}
                    className="rounded-full px-6"
                  >
                    Continue
                  </Button>
                ) : (
                  <Button
                    type="submit"
                    variant="primary"
                    size="medium"
                    leadingIcon={RiShieldCheckLine}
                    disabled={submitting}
                    className="rounded-full px-6"
                  >
                    {submitting
                      ? "Submitting Application..."
                      : "Submit Application"}
                  </Button>
                )}
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
