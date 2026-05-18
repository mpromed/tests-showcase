import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test37Main: RegisteredTest = {
  id: "test-37-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test37Main;
