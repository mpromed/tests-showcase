import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test64Main: RegisteredTest = {
  id: "test-64-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test64Main;
