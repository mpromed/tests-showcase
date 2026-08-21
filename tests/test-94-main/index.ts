import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test94Main: RegisteredTest = {
  id: "test-94-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test94Main;
