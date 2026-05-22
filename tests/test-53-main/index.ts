import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test53Main: RegisteredTest = {
  id: "test-53-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test53Main;
