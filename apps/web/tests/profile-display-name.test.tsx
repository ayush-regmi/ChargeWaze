import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AccountCard } from "@/components/profile/account-card";
import { displayNameError } from "@/components/profile/display-name";

const updateDisplayName = vi.fn();
vi.mock("@/app/(app)/profile/actions", () => ({
  updateDisplayName: (name: string) => updateDisplayName(name),
}));

function renderCard(displayName: string | null = "Ayush") {
  render(
    <AccountCard
      displayName={displayName}
      email="driver@example.com"
      profileId="11111111-1111-1111-1111-111111111111"
      createdAt="11/21/2026, 1:48:17 AM"
    />,
  );
}

describe("displayNameError", () => {
  it("accepts a trimmed name of 1 to 128 characters", () => {
    expect(displayNameError(" A ")).toBeNull();
    expect(displayNameError(`  ${"x".repeat(128)}  `)).toBeNull();
  });

  it("rejects blank and too-long names", () => {
    expect(displayNameError("   ")).toBe("Enter a name.");
    expect(displayNameError("x".repeat(129))).toBe("Use at most 128 characters.");
  });
});

describe("AccountCard", () => {
  beforeEach(() => updateDisplayName.mockReset());

  it("shows Not set when there is no name", () => {
    renderCard(null);
    expect(screen.getByText("Not set")).toBeInTheDocument();
  });

  it("saves a new name and shows it", async () => {
    updateDisplayName.mockResolvedValue({ displayName: "Road Tripper" });
    renderCard();

    fireEvent.click(screen.getByRole("button", { name: "Edit name" }));
    const input = screen.getByLabelText("Display name");
    expect(input).toHaveValue("Ayush");
    fireEvent.change(input, { target: { value: "  Road Tripper " } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(screen.getByText("Road Tripper")).toBeInTheDocument());
    expect(updateDisplayName).toHaveBeenCalledWith("  Road Tripper ");
    expect(screen.getByRole("status")).toHaveTextContent("Name saved.");
  });

  it("checks the name before calling the server", () => {
    renderCard();
    fireEvent.click(screen.getByRole("button", { name: "Edit name" }));
    fireEvent.change(screen.getByLabelText("Display name"), { target: { value: "  " } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Enter a name.");
    expect(updateDisplayName).not.toHaveBeenCalled();
  });

  it("keeps the form open with the server's error (demo account)", async () => {
    updateDisplayName.mockResolvedValue({
      error: "The public demo is read-only. You can still plan trips.",
    });
    renderCard();
    fireEvent.click(screen.getByRole("button", { name: "Edit name" }));
    fireEvent.change(screen.getByLabelText("Display name"), { target: { value: "Demo" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("The public demo is read-only."),
    );
    expect(screen.getByLabelText("Display name")).toHaveValue("Demo");
  });

  it("Cancel restores the read-only view", () => {
    renderCard();
    fireEvent.click(screen.getByRole("button", { name: "Edit name" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByText("Ayush")).toBeInTheDocument();
    expect(screen.queryByLabelText("Display name")).not.toBeInTheDocument();
  });
});
