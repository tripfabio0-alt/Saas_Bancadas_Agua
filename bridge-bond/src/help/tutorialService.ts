import { driver, DriveStep } from "driver.js";
import "driver.js/dist/driver.css";
import { MODULES_DOC } from "./helpData";

const STORAGE_KEY = "saas_completed_tutorials";

export function getCompletedTutorials(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function markTutorialCompleted(moduleId: string): void {
  try {
    const completed = getCompletedTutorials();
    if (!completed.includes(moduleId)) {
      completed.push(moduleId);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(completed));
    }
  } catch (e) {
    console.error(e);
  }
}

export function resetTutorialsProgress(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (e) {
    console.error(e);
  }
}

export function startTutorial(
  moduleId: string,
  language: "pt" | "en" = "pt",
  onComplete?: () => void
): boolean {
  const mod = MODULES_DOC.find((m) => m.id === moduleId);
  if (!mod || !mod.tourSteps || mod.tourSteps.length === 0) {
    return false;
  }

  const isEn = language === "en";

  const steps: DriveStep[] = mod.tourSteps.map((s) => {
    let targetElement: Element = document.body;

    if (s.element) {
      const candidates = s.element.split(",").map((c) => c.trim()).filter(Boolean);
      for (const cand of candidates) {
        try {
          const el = document.querySelector(cand);
          if (el) {
            targetElement = el;
            break;
          }
        } catch {
          // ignore invalid query selector
        }
      }
    }

    return {
      element: targetElement,
      popover: {
        title: s.title[isEn ? "en" : "pt"],
        description: s.description[isEn ? "en" : "pt"],
        side: s.side || "bottom",
        align: s.align || "center",
        popoverClass: "saas-driver-popover",
      },
    };
  });

  const driverObj = driver({
    showProgress: true,
    animate: true,
    allowClose: true,
    overlayColor: "rgba(5, 10, 25, 0.75)",
    stagePadding: 8,
    stageRadius: 10,
    prevBtnText: isEn ? "← Previous" : "← Anterior",
    nextBtnText: isEn ? "Next →" : "Próximo →",
    doneBtnText: isEn ? "Finish Tour ✓" : "Concluir Tutorial ✓",
    progressText: isEn ? "{{current}} of {{total}}" : "{{current}} de {{total}}",
    onHighlightStarted: (element) => {
      if (element && element !== document.body && typeof (element as Element).scrollIntoView === "function") {
        try {
          (element as Element).scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
        } catch {
          // ignore
        }
      }
    },
    onDestroyed: () => {
      markTutorialCompleted(moduleId);
      if (onComplete) onComplete();
    },
    steps,
  });

  driverObj.drive();
  return true;
}
