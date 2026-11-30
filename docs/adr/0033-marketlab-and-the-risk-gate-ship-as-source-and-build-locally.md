# 0033. MarketLab and the Risk Gate ship as source and build locally

Date: 2026-11-30
Status: Accepted (owner, 2026-11-30)

## Context

MarketLab and the Risk Gate run on the learner's machine in Docker. The QA course's ADR 0016 ships
its fault builds as built container images, so the planted faults are not readable at a glance.
Publishing images needs a container registry. Hosting and pushing to a registry is the kind of
recurring, outward-facing step that costs money and needs the owner's explicit approval.

MarketLab's faults are different from the QA course's. They are scenario files that drive one
program, not separate builds of the program.

## Decision

Both components ship as **source** inside the course release and the portfolio repository. The
learner builds the images with `docker compose build`. Python dependencies are pinned with hashes,
which is itself a T41 supply-chain example. No registry is used.

## Alternatives considered

- **Pre-built images in a registry.** These are faster for the learner and hide the scenarios
  better. They lost because they need a registry, which brings hosting, pushes and possible
  egress charges, for a benefit ADR 0016 already treats as optional in self-study.

## Consequences

- No cost to the owner or the learner, and nothing to keep hosted.
- A learner can read the scenario files and see what a test will do. ADR 0016 already accepts
  this for self-study, and results never claim to be an assessment.
- The first build needs internet access for Python packages and takes longer than pulling an image.
  The start-up check in T02/N1 times it.
- Code-path learners can read both services as worked examples in S10.
- **When to revisit.** Revisit if the course is offered for certification, or if build time on
  learners' machines proves to be a real barrier. Moving to a registry would then need the owner's
  billing approval.
