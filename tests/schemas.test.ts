import { describe, expect, it } from "vitest";
import { createDoctorSchema } from "@/modules/doctors/doctors.schema";
import { createEmergencyDoctorSchema } from "@/modules/emergency-doctors/emergency-doctors.schema";
import { createNurseSchema } from "@/modules/nurses/nurses.schema";
import { createAgentSchema } from "@/modules/agents/agents.schema";

describe("Domain Validation Schemas", () => {
  it("validates a complete doctor payload", () => {
    const res = createDoctorSchema.safeParse({
      name: "Dr. Jane Doe",
      email: "jane@meditouch.com",
      phone: "+8801711111111",
      district: "Dhaka",
      dob: "1990-05-12",
      gender: "Female",
      licenseId: "A-99881",
      specialization: "Cardiology",
      visitingFee: 1000,
      image: "https://pub-example.r2.dev/doctors/1.png",
      degrees: [
        { institution: "Dhaka Medical College", passedYear: "2015", degree: "MBBS" },
      ],
    });
    expect(res.success).toBe(true);
  });

  it("rejects doctor without degrees", () => {
    const res = createDoctorSchema.safeParse({
      name: "Dr. Jane Doe",
      email: "jane@meditouch.com",
      phone: "+8801711111111",
      district: "Dhaka",
      dob: "1990-05-12",
      gender: "Female",
      licenseId: "A-99881",
      specialization: "Cardiology",
      visitingFee: 1000,
      image: "https://pub-example.r2.dev/doctors/1.png",
      degrees: [],
    });
    expect(res.success).toBe(false);
  });

  it("validates emergency doctor, nurse, and agent schemas", () => {
    expect(
      createEmergencyDoctorSchema.safeParse({
        name: "Dr. Ali",
        email: "ali@meditouch.com",
        phone: "01711000000",
        specialization: "Trauma",
        hospital: "DMCH",
        district: "Dhaka",
        gender: "Male",
        dob: "1988-01-01",
        image: "https://pub-example.r2.dev/emergency-doctors/1.png",
      }).success
    ).toBe(true);

    expect(
      createNurseSchema.safeParse({
        name: "Nurse Maya",
        email: "maya@meditouch.com",
        phone: "01711000000",
        district: "Chattogram",
        charge: 500,
        gender: "Female",
        dob: "1995-03-10",
        image: "https://pub-example.r2.dev/nurses/1.png",
        degrees: [{ degree: "BSc Nursing", year: "2019", institution: "CMC" }],
      }).success
    ).toBe(true);

    expect(
      createAgentSchema.safeParse({
        name: "Agent Karim",
        email: "karim@meditouch.com",
        phone: "01711000000",
        address: "Sylhet",
        dob: "1994-07-20",
        gender: "Male",
        image: "https://pub-example.r2.dev/agents/1.png",
      }).success
    ).toBe(true);
  });
});
