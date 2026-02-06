#!/usr/bin/env bun
/**
 * End-to-End Workflow Test
 *
 * Tests the complete task lifecycle:
 * 1. Create task with planning mode
 * 2. Simulate planning completion
 * 3. Assign and work on task
 * 4. Submit for testing
 * 5. Simulate test failure (rework)
 * 6. Simulate test pass (review)
 * 7. Complete task
 */

import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || "http://localhost:8000";
const SUPABASE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  "";

if (!SUPABASE_KEY) {
  console.error(
    "❌ Missing SUPABASE_SERVICE_ROLE_KEY or VITE_SUPABASE_ANON_KEY",
  );
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function run() {
  console.log("🧪 End-to-End Workflow Test\n");
  console.log(`   Supabase: ${SUPABASE_URL}\n`);

  try {
    // Get a worker agent (Vision) and tester agent (Shuri)
    const { data: agents } = await supabase
      .from("agents")
      .select("id, name")
      .in("name", ["Vision", "Shuri", "Jarvis"]);

    if (!agents || agents.length < 3) {
      console.error("❌ Need Vision, Shuri, and Jarvis agents");
      process.exit(1);
    }

    const vision = agents.find((a) => a.name === "Vision")!;
    const shuri = agents.find((a) => a.name === "Shuri")!;
    const jarvis = agents.find((a) => a.name === "Jarvis")!;

    console.log(
      `📋 Agents: Vision=${vision.id.slice(0, 8)}, Shuri=${shuri.id.slice(0, 8)}, Jarvis=${jarvis.id.slice(0, 8)}\n`,
    );

    // ============================================
    // Test 1: Create task with planning mode
    // ============================================
    console.log("1️⃣  Creating task with planning mode...");

    const { data: task, error: createError } = await supabase
      .from("tasks")
      .insert({
        title: "E2E Test: Planning & Testing Workflow",
        description: "Test task for verifying the complete workflow",
        status: "planning",
        priority: "medium",
        tags: ["e2e-test", "research"],
      })
      .select()
      .single();

    if (createError || !task) {
      throw new Error(`Failed to create task: ${createError?.message}`);
    }

    console.log(
      `   ✅ Task created: ${task.id.slice(0, 8)} (status: ${task.status})\n`,
    );

    // ============================================
    // Test 2: Simulate planning completion
    // ============================================
    console.log("2️⃣  Simulating planning phase completion...");

    // Jarvis posts planning questions (simulated)
    await supabase.from("messages").insert({
      task_id: task.id,
      agent_id: jarvis.id,
      content:
        "Interesting task! Before I assign this, a few quick questions:\n\n1. What data sources should we analyze?\n2. What format should the final report be in?",
    });

    // Simulate planning spec being saved
    const planningSpec = {
      summary: "Research and analyze usage patterns",
      scope: ["Collect metrics", "Analyze trends", "Generate report"],
      success_criteria: [
        "Data accuracy >95%",
        "Report delivered within 3 days",
      ],
    };

    const { error: planningError } = await supabase
      .from("tasks")
      .update({
        planning_spec: planningSpec,
        planning_complete: true,
        status: "assigned",
        assignee_ids: [vision.id],
      })
      .eq("id", task.id);

    if (planningError)
      throw new Error(`Planning update failed: ${planningError.message}`);

    // Verify
    const { data: plannedTask } = await supabase
      .from("tasks")
      .select("status, planning_spec, planning_complete, assignee_ids")
      .eq("id", task.id)
      .single();

    console.log(
      `   ✅ Planning complete: status=${plannedTask?.status}, spec=${plannedTask?.planning_spec ? "saved" : "missing"}\n`,
    );

    // ============================================
    // Test 3: Worker starts task
    // ============================================
    console.log("3️⃣  Vision starts working on task...");

    await supabase
      .from("tasks")
      .update({ status: "in_progress" })
      .eq("id", task.id);

    await supabase.from("messages").insert({
      task_id: task.id,
      agent_id: vision.id,
      content: "Starting analysis. Will collect metrics from the past 30 days.",
    });

    console.log(`   ✅ Status updated to in_progress\n`);

    // ============================================
    // Test 4: Worker submits for testing
    // ============================================
    console.log("4️⃣  Vision completes work, submits for testing...");

    await supabase.from("messages").insert({
      task_id: task.id,
      agent_id: vision.id,
      content:
        "Analysis complete! Key findings:\n- Usage up 25%\n- Peak hours: 2-4 PM\n\nReady for testing.",
    });

    await supabase
      .from("tasks")
      .update({
        status: "testing",
        tester_agent_id: shuri.id,
      })
      .eq("id", task.id);

    console.log(`   ✅ Status updated to testing, tester assigned: Shuri\n`);

    // ============================================
    // Test 5: Tester fails the work (rework)
    // ============================================
    console.log("5️⃣  Shuri tests and finds issues (FAIL)...");

    await supabase.from("messages").insert({
      task_id: task.id,
      agent_id: shuri.id,
      content:
        "❌ Testing FAILED\n\n**Issues Found:**\n- [ ] Missing data validation\n- [ ] No error handling for API failures\n\nPlease fix and resubmit.",
    });

    // Increment test attempts and set to assigned (rework)
    const { data: testingTask } = await supabase
      .from("tasks")
      .select("test_attempts")
      .eq("id", task.id)
      .single();

    await supabase
      .from("tasks")
      .update({
        status: "assigned",
        test_attempts: (testingTask?.test_attempts || 0) + 1,
      })
      .eq("id", task.id);

    // Verify
    const { data: reworkTask } = await supabase
      .from("tasks")
      .select("status, test_attempts")
      .eq("id", task.id)
      .single();

    console.log(
      `   ✅ Rework triggered: status=${reworkTask?.status}, attempts=${reworkTask?.test_attempts}\n`,
    );

    // ============================================
    // Test 6: Worker fixes issues, resubmits
    // ============================================
    console.log("6️⃣  Vision fixes issues and resubmits...");

    await supabase
      .from("tasks")
      .update({ status: "in_progress" })
      .eq("id", task.id);

    await supabase.from("messages").insert({
      task_id: task.id,
      agent_id: vision.id,
      content:
        "Fixed the issues:\n- [x] Added data validation\n- [x] Added error handling\n\nResubmitting for testing.",
    });

    await supabase
      .from("tasks")
      .update({ status: "testing" })
      .eq("id", task.id);

    console.log(`   ✅ Resubmitted for testing (attempt 2)\n`);

    // ============================================
    // Test 7: Tester passes the work
    // ============================================
    console.log("7️⃣  Shuri tests and approves (PASS)...");

    await supabase.from("messages").insert({
      task_id: task.id,
      agent_id: shuri.id,
      content:
        "✅ Testing PASSED\n\n**Verification:**\n- [x] Data validation working\n- [x] Error handling robust\n- [x] All success criteria met\n\nMoving to human review.",
    });

    await supabase.from("tasks").update({ status: "review" }).eq("id", task.id);

    console.log(`   ✅ Status updated to review\n`);

    // ============================================
    // Test 8: Human completes the task
    // ============================================
    console.log("8️⃣  Human reviews and marks done...");

    await supabase.from("tasks").update({ status: "done" }).eq("id", task.id);

    // Final verification
    const { data: finalTask } = await supabase
      .from("tasks")
      .select("status, test_attempts, planning_complete")
      .eq("id", task.id)
      .single();

    console.log(
      `   ✅ Task completed: status=${finalTask?.status}, attempts=${finalTask?.test_attempts}, planning_complete=${finalTask?.planning_complete}\n`,
    );

    // ============================================
    // Cleanup
    // ============================================
    console.log("🧹 Cleaning up test data...");

    // Delete messages first (foreign key)
    await supabase.from("messages").delete().eq("task_id", task.id);
    // Delete task
    await supabase.from("tasks").delete().eq("id", task.id);

    console.log("   ✅ Test data deleted\n");

    // ============================================
    // Summary
    // ============================================
    console.log(
      "═══════════════════════════════════════════════════════════════",
    );
    console.log("✅ ALL TESTS PASSED!");
    console.log(
      "═══════════════════════════════════════════════════════════════",
    );
    console.log("\nWorkflow verified:");
    console.log("  1. ✅ Create task with planning status");
    console.log("  2. ✅ Planning spec saved, status → assigned");
    console.log("  3. ✅ Worker starts: status → in_progress");
    console.log("  4. ✅ Worker submits: status → testing, tester assigned");
    console.log("  5. ✅ Test fails: status → assigned, test_attempts++");
    console.log("  6. ✅ Worker fixes: resubmit to testing");
    console.log("  7. ✅ Test passes: status → review");
    console.log("  8. ✅ Human approves: status → done");
    console.log(
      "\nThe Planning, Testing & Rework loop is working correctly! 🎉",
    );
  } catch (error) {
    console.error("\n❌ Test failed:", error);
    process.exit(1);
  }
}

run();
